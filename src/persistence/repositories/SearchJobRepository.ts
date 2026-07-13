import { eq } from "drizzle-orm";
import { db as defaultDb } from "../db.js";
import { searchJobs } from "../schema.js";
import {
  SearchJob,
  SearchJobCreate,
  SearchJobStatus,
} from "../../domain/SearchJob.js";
import { Marketplace } from "../../domain/Product.js";

type Db = typeof defaultDb;

function toDomain(row: typeof searchJobs.$inferSelect): SearchJob {
  return {
    id: row.id,
    marketplace: row.marketplace as Marketplace,
    query: row.query,
    status: row.status as SearchJobStatus,
    resultCount: row.resultCount ?? undefined,
    errorMessage: row.errorMessage ?? undefined,
    createdAt: row.createdAt,
    completedAt: row.completedAt ?? undefined,
  };
}

export class SearchJobRepository {
  constructor(private readonly db: Db = defaultDb) {}

  async create(input: SearchJobCreate): Promise<SearchJob> {
    const [row] = await this.db
      .insert(searchJobs)
      .values({
        id: input.id,
        marketplace: input.marketplace,
        query: input.query,
        status: "queued",
      })
      .returning();
    if (!row) throw new Error("Insert did not return row");
    return toDomain(row);
  }

  async findById(id: string): Promise<SearchJob | null> {
    const rows = await this.db
      .select()
      .from(searchJobs)
      .where(eq(searchJobs.id, id))
      .limit(1);
    return rows.length > 0 ? toDomain(rows[0]!) : null;
  }

  async markRunning(id: string): Promise<void> {
    await this.db
      .update(searchJobs)
      .set({ status: "running" })
      .where(eq(searchJobs.id, id));
  }

  async markCompleted(id: string, resultCount: number): Promise<void> {
    await this.db
      .update(searchJobs)
      .set({
        status: "completed",
        resultCount,
        completedAt: new Date(),
      })
      .where(eq(searchJobs.id, id));
  }

  async markFailed(id: string, errorMessage: string): Promise<void> {
    await this.db
      .update(searchJobs)
      .set({
        status: "failed",
        errorMessage,
        completedAt: new Date(),
      })
      .where(eq(searchJobs.id, id));
  }
}
