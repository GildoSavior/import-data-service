export interface EbayTokenResponse {
  access_token: string;
  expires_in: number;
  token_type: string;
}

export interface EbayPrice {
  value: string;
  currency: string;
}

export interface EbayShippingOption {
  shippingCost?: EbayPrice;
  shippingCostType?: string;
  minEstimatedDeliveryDate?: string;
  maxEstimatedDeliveryDate?: string;
  shipToLocationUsedForEstimate?: {
    country: string;
  };
}

export interface EbaySeller {
  username?: string;
  feedbackPercentage?: string;
  feedbackScore?: number;
}

export interface EbayItemLocation {
  country?: string;
  postalCode?: string;
}

export interface EbayImage {
  imageUrl?: string;
}

export interface EbayItemSummary {
  itemId: string;
  title: string;
  price: EbayPrice;
  itemWebUrl: string;
  image?: EbayImage;
  seller?: EbaySeller;
  condition?: string;
  conditionId?: string;
  shippingOptions?: EbayShippingOption[];
  itemLocation?: EbayItemLocation;
  categories?: { categoryId: string; categoryName?: string }[];
  buyingOptions?: string[];
  topRatedBuyingExperience?: boolean;
}

export interface EbaySearchResponse {
  href?: string;
  total?: number;
  limit?: number;
  offset?: number;
  itemSummaries?: EbayItemSummary[];
  warnings?: unknown[];
}

export interface EbayErrorResponse {
  errors?: Array<{
    errorId: number;
    domain: string;
    category: string;
    message: string;
    longMessage?: string;
  }>;
}
