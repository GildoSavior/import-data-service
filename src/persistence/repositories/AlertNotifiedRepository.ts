import { eq, and } from "drizzle-orm";
import { db as defaultDb } from "../db.js";
import { alertsNotified } from "../schema.js";
import {
  AlertNotifiedRecord,
  AlertType,
  AlertAction,
} from "../../domain/AlertNotified.js";

type Db = typeof defaultDb;

export class AlertNotifiedRepository {
  constructor(private readonly db: Db = defaultDb) {}

  async wasNotified(productId: number, alertType: AlertType): Promise<boolean> {
    const rows = await this.db
      .select()
      .from(alertsNotified)
      .where(
        and(
          eq(alertsNotified.productId, productId),
          eq(alertsNotified.alertType, alertType)
        )
      )
      .limit(1);
    return rows.length > 0;
  }

  async markNotified(
    productId: number,
    alertType: AlertType,
    metadata?: Record<string, unknown>
  ): Promise<void> {
    await this.db
      .insert(alertsNotified)
      .values({
        productId,
        alertType,
        metadata: metadata ?? null,
      })
      .onConflictDoNothing({
        target: [alertsNotified.productId, alertsNotified.alertType],
      });
  }

  async recordAction(
    productId: number,
    alertType: AlertType,
    action: AlertAction
  ): Promise<void> {
    await this.db
      .update(alertsNotified)
      .set({ action, actionAt: new Date() })
      .where(
        and(
          eq(alertsNotified.productId, productId),
          eq(alertsNotified.alertType, alertType)
        )
      );
  }

  async findByProductId(
    productId: number
  ): Promise<AlertNotifiedRecord[]> {
    const rows = await this.db
      .select()
      .from(alertsNotified)
      .where(eq(alertsNotified.productId, productId));
    return rows.map((r) => ({
      productId: r.productId,
      alertType: r.alertType as AlertType,
      notifiedAt: r.notifiedAt,
      action: (r.action as AlertAction) ?? undefined,
      actionAt: r.actionAt ?? undefined,
      metadata: (r.metadata as Record<string, unknown> | null) ?? undefined,
    }));
  }
}
