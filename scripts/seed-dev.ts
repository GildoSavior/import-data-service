import { ProductRepository } from "../src/persistence/repositories/ProductRepository.js";

const repo = new ProductRepository();
await repo.deleteAll();
await repo.upsertMany([
  { marketplace: "ebay", externalId: "seed-e1", title: "iPhone 15 128GB", productUrl: "https://ebay.com/seed-e1", priceUsd: 749, shippingUsd: 25, seller: "topmobiles", sellerRating: 99.4, sellerReviewCount: 12400, condition: "new" },
  { marketplace: "amazon", externalId: "seed-a1", title: "MacBook Air M2", productUrl: "https://amazon.com/seed-a1", priceUsd: 1099, seller: "Amazon.com", sellerRating: 97, sellerReviewCount: 5000, condition: "new" },
  { marketplace: "aliexpress", externalId: "seed-x1", title: "Wireless Earbuds", productUrl: "https://aliexpress.com/seed-x1", priceUsd: 19.99, seller: "shop_88", sellerRating: 96, sellerReviewCount: 3200, condition: "new" },
]);
console.log("✅ Seed complete");
process.exit(0);
