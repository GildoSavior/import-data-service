import { Opportunity } from "../domain/Opportunity.js";

// MarkdownV2 requer escape de: _ * [ ] ( ) ~ ` > # + - = | { } . !
function escapeMd(text: string): string {
  return text.replace(/([_*\[\]()~`>#+\-=|{}.!])/g, "\\$1");
}

function formatKz(amount: number): string {
  return Math.round(amount).toLocaleString("pt-PT").replace(/\s/g, ".");
}

function formatUsd(amount: number): string {
  return amount.toFixed(2);
}

export class TelegramMessageFormatter {
  formatOpportunityAlert(opp: Opportunity): {
    text: string;
    replyMarkup: unknown;
  } {
    const title = escapeMd(opp.title.substring(0, 90));
    const seller = escapeMd(opp.seller);
    const marketplace = escapeMd(opp.marketplace);
    const url = opp.productUrl;

    const price = escapeMd(formatUsd(opp.currentPriceUsd));
    const median = escapeMd(formatUsd(opp.medianPriceUsd));
    const discount = escapeMd(opp.discountPct.toFixed(2));
    const rating = escapeMd(opp.sellerRating.toFixed(1));
    const reviews = escapeMd(opp.sellerReviewCount.toLocaleString("pt-PT"));

    let costLine = "";
    if (opp.importCost) {
      costLine =
        `\n💵 *Custo total estimado:* ${escapeMd(formatKz(opp.importCost.totalKz))} Kz` +
        ` \\(${escapeMd(formatUsd(opp.importCost.totalUsdEquivalent))} USD\\)` +
        `\n📦 Categoria: ${escapeMd(opp.importCost.category)}` +
        `\n💳 Cartão: ${escapeMd(opp.importCost.cardGroup)}`;
    }

    const text =
      `🔥 *Oportunidade detectada*\n\n` +
      `📦 *${title}*\n` +
      `🏪 Marketplace: ${marketplace}\n\n` +
      `💰 Preço atual: *$${price}* USD\n` +
      `📊 Mediana 30d: $${median} USD\n` +
      `📉 Desconto: *${discount}%* abaixo da mediana\n\n` +
      `👤 Vendedor: ${seller}\n` +
      `⭐ Rating: ${rating}% \\(${reviews} avaliações\\)` +
      costLine +
      `\n\n[🔗 Ver produto](${url})`;

    const replyMarkup = {
      inline_keyboard: [
        [
          { text: "✅ Comprei", callback_data: `bought_${opp.productId}` },
          { text: "⭐ Radar", callback_data: `radar_${opp.productId}` },
          { text: "🗑 Ignorar", callback_data: `ignored_${opp.productId}` },
        ],
      ],
    };

    return { text, replyMarkup };
  }
}
