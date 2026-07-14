export type AlertType = "opportunity_detected" | "price_drop" | "back_in_stock";
export type AlertAction = "bought" | "ignored" | "radar";

export interface AlertNotifiedRecord {
  productId: number;
  alertType: AlertType;
  notifiedAt: Date;
  action?: AlertAction;
  actionAt?: Date;
  metadata?: Record<string, unknown>;
}
