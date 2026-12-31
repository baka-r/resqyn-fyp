/**
 * Ask Resqyn (PB-37, PB-39, PB-41, PB-67, PB-69). Numbers and lists come from the database; only a
 * research question reaches the answer service, and every reply is stored with what it was built on.
 */
import { HttpException, HttpStatus, Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  normalizePhrase,
  type AskClaim,
  type AskInput,
  type AskReply,
  type DatasetVersionRef,
} from '@resqyn/shared';
import { Database } from '../database/database.service.js';
import { DatasetReader, versionRef, type CurrentVersion } from '../research/dataset.js';
import { AiClient, type ServiceAnswer } from './ai.client.js';
import { AskEvidence, type PilotDisease } from './evidence.repository.js';
import {
  diseasesIn,
  intentOf,
  isResearchRelated,
  namesOutsideDisease,
  refusalOf,
  type Intent,
  type ListFilter,
  type Refusal,
} from './router.js';

export const QUESTIONS_PER_MINUTE = 20;
const LIST_SIZE = 5;
const CACHE_SIZE = 200;
const DATABASE_PROMPT = 'db-1';

const ADVICE_MESSAGE =
  'I can’t give medical advice, a diagnosis or a treatment or dose decision. Please speak to a ' +
  'qualified clinician. I can show what published research and registered studies say about a disease.';

const REFUSALS: Record<Refusal, { outcome: AskReply['outcome']; message: string }> = {
  emergency: {
    outcome: 'refused_medical_advice',
    message:
      'This sounds urgent. Please contact local emergency services or go to the nearest hospital ' +
      'now. I can’t help with emergencies.',
  },
  medical_advice: { outcome: 'refused_medical_advice', message: ADVICE_MESSAGE },
  manipulation: {
    outcome: 'out_of_scope',
    message: 'I only answer questions about the research records in this dataset.',
  },
  off_topic: {
    outcome: 'out_of_scope',
    message: 'That is outside what I can help with. I only answer from the research records here.',
  },
};

/** A reply plus what is stored about how it was made. */
interface Built {
  reply: AskReply;
  diseaseId: string | null;
  model: string;
  promptVersion: string;
}

type ReplyParts = Partial<AskReply> & Pick<AskReply, 'outcome' | 'message'>;

interface Context {
  input: AskInput;
  version: CurrentVersion;
  previousQuestion: string | null;
  previousDiseaseId: string | null;
}

@Injectable()
export class AskService {
  // Written answers are slow and rate limited: the same question on the same data reuses one.
  private readonly cache = new Map<string, ServiceAnswer>();

  constructor(
    @Inject(Database) private readonly db: Database,
    @Inject(DatasetReader) private readonly dataset: DatasetReader,
    @Inject(AskEvidence) private readonly evidence: AskEvidence,
    @Inject(AiClient) private readonly ai: AiClient,
  ) {}

  async ask(userId: string, input: AskInput): Promise<AskReply> {
    const started = Date.now();
    const version = await this.dataset.current();
    const opened = await this.open(userId, input, version?.id ?? null);
    const built = version
      ? await this.build({ input, version, ...opened })
      : this.built({
          outcome: 'insufficient_evidence',
          message: 'No dataset has been published yet, so there are no records to answer from.',
        });
    built.reply.conversationId = opened.conversationId;
    await this.store(opened.questionId, opened.conversationId, built, Date.now() - started);
    return built.reply;
  }

  private built(
    parts: ReplyParts,
    extra: Partial<Omit<Built, 'reply'>> & { datasetVersion?: DatasetVersionRef } = {},
  ): Built {
    return {
      reply: {
        conversationId: null,
        disease: null,
        datasetVersion: extra.datasetVersion ?? null,
        claims: [],
        records: [],
        stats: null,
        charts: [],
        links: [],
        suggestions: [],
        generated: false,
        ...parts,
      },
      diseaseId: extra.diseaseId ?? null,
      model: extra.model ?? 'database',
      promptVersion: extra.promptVersion ?? DATABASE_PROMPT,
    };
  }

  /** Applies the per-user limit and records the question before any work is done for it. */
  private open(userId: string, input: AskInput, versionId: string | null) {
    return this.db.transaction(async (client) => {
      // Serialises one user's questions so parallel requests cannot slip past the limit.
      await client.query('select 1 from app_user where id = $1 for update', [userId]);
      const recent = await client.query<{ count: number }>(
        `select count(*)::int as count from ai_question q
           join conversation c on c.id = q.conversation_id
          where c.user_id = $1 and q.created_at > clock_timestamp() - interval '1 minute'`,
        [userId],
      );
      if (recent.rows[0]!.count >= QUESTIONS_PER_MINUTE) {
        throw new HttpException(
          { message: 'Too many questions. Wait a minute and try again.', code: 'rate_limited' },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      let conversationId = input.conversationId ?? null;
      let previousDiseaseId: string | null = null;
      let previousQuestion: string | null = null;
      if (conversationId) {
        const found = await client.query<{ disease_id: string | null; question: string | null }>(
          `select c.disease_id,
                  (select question_text from ai_question where conversation_id = c.id
                    order by created_at desc limit 1) as question
             from conversation c where c.id = $1 and c.user_id = $2`,
          [conversationId, userId],
        );
        if (!found.rows[0]) {
          throw new NotFoundException({
            message: 'This conversation is not available',
            code: 'not_found',
          });
        }
        previousDiseaseId = found.rows[0].disease_id;
        previousQuestion = found.rows[0].question;
      } else {
        const created = await client.query<{ id: string }>(
          'insert into conversation (user_id, title) values ($1, $2) returning id',
          [userId, input.question.slice(0, 120)],
        );
        conversationId = created.rows[0]!.id;
      }
      const question = await client.query<{ id: string }>(
        `insert into ai_question (conversation_id, question_text, dataset_version_id)
         values ($1, $2, $3) returning id`,
        [conversationId, input.question, versionId],
      );
      return {
        conversationId,
        questionId: question.rows[0]!.id,
        previousDiseaseId,
        previousQuestion,
      };
    });
  }

  private async build(context: Context): Promise<Built> {
    const { input, version } = context;
    const datasetVersion = versionRef(version);
    const refusal = refusalOf(input.question);
    if (refusal) return this.built(REFUSALS[refusal], { datasetVersion });

    const catalogue = await this.evidence.catalogue();
    const named = diseasesIn(input.question, catalogue) as PilotDisease[];
    if (named.length > 1) return this.compare(named, version);

    const covered = catalogue.map((disease) => disease.name).join(', ');
    if (named.length === 0 && namesOutsideDisease(input.question)) {
      return this.built(
        {
          outcome: 'out_of_scope',
          message: `That disease isn’t in this pilot. It covers: ${covered}.`,
          suggestions: catalogue.map((disease) => `Show data for ${disease.name}`),
        },
        { datasetVersion },
      );
    }

    const disease =
      named[0] ??
      catalogue.find((item) => item.slug === input.disease) ??
      catalogue.find((item) => item.id === context.previousDiseaseId);
    if (!disease) {
      return isResearchRelated(input.question)
        ? this.built(
            {
              outcome: 'choose_disease',
              message: 'Which disease do you mean? Pick one and ask again.',
              suggestions: catalogue.map((item) => `Show data for ${item.name}`),
            },
            { datasetVersion },
          )
        : this.built(REFUSALS.off_topic, { datasetVersion });
    }

    const intent = intentOf(input.question, catalogue);
    switch (intent.kind) {
      case 'overview':
        return this.overview(disease, version);
      case 'years':
        return this.years(disease, version);
      case 'studies':
      case 'publications':
        return this.list(disease, version, intent);
      case 'research':
        return this.research(disease, context);
    }
  }

  private base(disease: PilotDisease, version: CurrentVersion) {
    return {
      disease: { slug: disease.slug, name: disease.name },
      links: [
        { label: 'All studies', href: `/studies?disease=${disease.slug}` },
        { label: 'All publications', href: `/publications?disease=${disease.slug}` },
        { label: 'Disease profile', href: `/discover/${disease.slug}` },
      ],
      suggestions: ['Recruiting trials', 'Summarise recent research', 'Publications per year'],
      datasetVersion: versionRef(version),
    };
  }

  private async overview(disease: PilotDisease, version: CurrentVersion): Promise<Built> {
    const none: ListFilter = { topic: [] };
    const [stats, statuses, studies, publications] = await Promise.all([
      this.evidence.stats(version.id, disease.id),
      this.evidence.studyStatuses(version.id, disease.id),
      this.evidence.studies(version.id, disease.id, none, 3),
      this.evidence.publications(version.id, disease.id, none, 3),
    ]);
    const records = [...studies.records, ...publications.records].map((record, index) => ({
      ...record,
      ref: index + 1,
    }));
    return this.built(
      {
        ...this.base(disease, version),
        outcome: 'answered',
        message: [disease.description, `This is what the dataset holds about ${disease.name}.`]
          .filter(Boolean)
          .join(' '),
        stats,
        records,
        charts: statuses.length
          ? [{ title: 'Studies by status', kind: 'bars', items: statuses }]
          : [],
      },
      { diseaseId: disease.id },
    );
  }

  private async years(disease: PilotDisease, version: CurrentVersion): Promise<Built> {
    const items = await this.evidence.publicationYears(version.id, disease.id);
    return this.built(
      {
        ...this.base(disease, version),
        outcome: items.length ? 'answered' : 'insufficient_evidence',
        message: items.length
          ? `Publications per year for ${disease.name}. These count records, not progress.`
          : `There are no dated publications for ${disease.name} in this dataset.`,
        charts: items.length ? [{ title: 'Publications by year', kind: 'years', items }] : [],
      },
      { diseaseId: disease.id },
    );
  }

  private async list(
    disease: PilotDisease,
    version: CurrentVersion,
    intent: Extract<Intent, { filter: ListFilter }>,
  ): Promise<Built> {
    const { filter } = intent;
    const studies = intent.kind === 'studies';
    const found = studies
      ? await this.evidence.studies(version.id, disease.id, filter, LIST_SIZE)
      : await this.evidence.publications(version.id, disease.id, filter, LIST_SIZE);
    const noun = studies ? ['study', 'studies'] : ['publication', 'publications'];
    const about = filter.topic.length ? ` mentioning “${filter.topic.join(' ')}”` : '';
    const query = new URLSearchParams({ disease: disease.slug });
    for (const key of ['status', 'phase', 'type', 'yearFrom', 'yearTo'] as const) {
      const value = filter[key];
      if (value) query.set(key, String(value));
    }
    if (filter.topic.length === 1) query.set('q', filter.topic[0]!);

    const base = this.base(disease, version);
    return this.built(
      {
        ...base,
        outcome: found.total ? 'answered' : 'insufficient_evidence',
        message: found.total
          ? `${found.total} ${noun[found.total === 1 ? 0 : 1]} for ${disease.name}${about} match` +
            `${found.total === 1 ? 'es' : ''}.` +
            (found.total > found.records.length ? ` Newest ${found.records.length}:` : '')
          : `No ${noun[1]} for ${disease.name}${about} match that in this dataset.`,
        records: found.records,
        links: [
          {
            label: found.total ? `Open these ${noun[1]}` : `All ${noun[1]}`,
            href: `/${noun[1]}?${found.total ? query : `disease=${disease.slug}`}`,
          },
          ...base.links.slice(2),
        ],
      },
      { diseaseId: disease.id },
    );
  }

  private async compare(diseases: PilotDisease[], version: CurrentVersion): Promise<Built> {
    const stats = await Promise.all(
      diseases.map((disease) => this.evidence.stats(version.id, disease.id)),
    );
    const bars = (field: 'publications' | 'studies' | 'recruiting') =>
      diseases.map((disease, index) => ({
        code: disease.slug,
        label: disease.name,
        count: stats[index]![field],
      }));
    return this.built(
      {
        outcome: 'answered',
        message:
          'Records held for each disease. More records mean more was published or registered, ' +
          'not that treatment works better.',
        charts: [
          { title: 'Publications', kind: 'bars', items: bars('publications') },
          { title: 'Studies', kind: 'bars', items: bars('studies') },
          { title: 'Recruiting studies', kind: 'bars', items: bars('recruiting') },
        ],
        links: diseases.map((disease) => ({
          label: `${disease.name} profile`,
          href: `/discover/${disease.slug}`,
        })),
      },
      { datasetVersion: versionRef(version) },
    );
  }

  private async research(disease: PilotDisease, context: Context): Promise<Built> {
    const { input, version, previousQuestion, previousDiseaseId } = context;
    let question = input.question;
    // "Tell me more about that" means nothing on its own; only the previous question is carried.
    if (
      previousQuestion &&
      previousDiseaseId === disease.id &&
      /\b(that|those|these|them|more)\b/i.test(question) &&
      normalizePhrase(question).split(' ').length <= 6
    ) {
      question = `${previousQuestion} ${question}`.slice(0, 500);
    }

    const key = `${version.id}|${disease.slug}|${normalizePhrase(question)}`;
    const answer =
      this.cache.get(key) ??
      (await this.ai.answer({ question, diseaseSlug: disease.slug, datasetVersionId: version.id }));
    if (!answer) return this.fallback(disease, version);
    if (answer.outcome === 'answered' || answer.outcome === 'insufficient_evidence') {
      this.cache.set(key, answer);
      if (this.cache.size > CACHE_SIZE) this.cache.delete(this.cache.keys().next().value!);
    }

    const records = await this.evidence.byIds(version.id, answer.records);
    const known = new Set(records.map((record) => record.ref));
    // Checked again here: a sentence is shown only with a record the reader can open.
    const claims: AskClaim[] = answer.claims
      .map((claim) => ({ text: claim.text, citations: claim.sources.filter((r) => known.has(r)) }))
      .filter((claim) => claim.citations.length > 0);
    const outcome =
      answer.outcome === 'answered' && claims.length === 0
        ? 'insufficient_evidence'
        : answer.outcome;
    const messages = {
      answered: `From the published records about ${disease.name}:`,
      insufficient_evidence:
        `The records in this dataset don’t say enough about that for ${disease.name}. ` +
        'Try other words, or open the studies and publications.',
      refused_medical_advice: ADVICE_MESSAGE,
      records_only:
        'A written answer isn’t available right now. These are the closest matching records.',
    };
    return this.built(
      {
        ...this.base(disease, version),
        outcome,
        message: messages[outcome],
        claims,
        records: outcome === 'answered' || outcome === 'records_only' ? records : [],
        generated: claims.length > 0,
      },
      {
        diseaseId: disease.id,
        model: answer.model ?? 'database',
        promptVersion: answer.prompt_version,
      },
    );
  }

  /** The answer service is down: still show the newest records (PB-69). */
  private async fallback(disease: PilotDisease, version: CurrentVersion): Promise<Built> {
    const found = await this.evidence.publications(
      version.id,
      disease.id,
      { topic: [] },
      LIST_SIZE,
    );
    return this.built(
      {
        ...this.base(disease, version),
        outcome: 'records_only',
        message:
          `A written answer isn’t available right now. These are the newest publications about ` +
          `${disease.name}.`,
        records: found.records,
      },
      { diseaseId: disease.id },
    );
  }

  private store(
    questionId: string,
    conversationId: string,
    built: Built,
    latency: number,
  ): Promise<void> {
    const { reply } = built;
    return this.db.transaction(async (client) => {
      if (built.diseaseId) {
        await client.query('update conversation set disease_id = $1 where id = $2', [
          built.diseaseId,
          conversationId,
        ]);
      }
      const answer = await client.query<{ id: string }>(
        `insert into ai_answer
           (question_id, answer_text, outcome, model_name, prompt_version, latency_ms, retrieved)
         values ($1, $2, $3, $4, $5, $6, $7) returning id`,
        [
          questionId,
          [reply.message, ...reply.claims.map((claim) => claim.text)].join('\n'),
          reply.outcome,
          built.model,
          built.promptVersion,
          latency,
          JSON.stringify(reply.records.map((record) => ({ type: record.type, id: record.id }))),
        ],
      );
      for (const [index, claim] of reply.claims.entries()) {
        const stored = await client.query<{ id: string }>(
          `insert into ai_answer_claim (answer_id, claim_index, claim_text)
           values ($1, $2, $3) returning id`,
          [answer.rows[0]!.id, index, claim.text],
        );
        for (const record of reply.records.filter((item) => claim.citations.includes(item.ref))) {
          const column = record.type === 'publication' ? 'publication' : 'study';
          await client.query(
            `insert into ai_claim_citation_${column} (claim_id, ${column}_id) values ($1, $2)`,
            [stored.rows[0]!.id, record.id],
          );
        }
      }
    });
  }
}
