/**
 * Names of the elements the click-by-click guides point at (data-guide="…"). Screens set them, the guide steps in
 * src/lib/admin/guides.ts refer to them, so a renamed button or a moved panel doesn't break a guide.
 */
export const G = {
  // Shell
  navHome: "nav-home",
  navOrders: "nav-orders",
  navProducts: "nav-products",
  navMessages: "nav-messages",
  navMore: "nav-more",
  menuMode: "menu-mode",
  help: "help",
  listen: "listen",
  // Home
  homeAddProduct: "home-add-product",
  homeEditProduct: "home-edit-product",
  homeShip: "home-ship",
  homeRefund: "home-refund",
  homeAuction: "home-auction",
  homeMessages: "home-messages",
  homeDiscount: "home-discount",
  homeAnnouncement: "home-announcement",
  homeSales: "home-sales",
  // "Refund or cancel an order" on Home asks two questions
  refundAsked: "refund-asked",
  refundSelf: "refund-self",
  refundOrders: "refund-orders",
  // Products
  addProduct: "add-product",
  listSearch: "list-search",
  productPrice: "product-price",
  productStock: "product-stock",
  inlineEdit: "inline-edit",
  inlineSave: "inline-save",
  formPhotos: "form-photos",
  formTitle: "form-title",
  formCategory: "form-category",
  formDescription: "form-description",
  formPrice: "form-price",
  formStock: "form-stock",
  formWeight: "form-weight",
  formVisible: "form-visible",
  formMore: "form-more",
  formSave: "form-save",
  // Orders
  orderCard: "order-card",
  nextStep: "next-step",
  shipping: "order-shipping",
  addressCheck: "address-check",
  labelPackage: "label-package",
  getRates: "get-rates",
  rateList: "rate-list",
  buyLabel: "buy-label",
  openLabel: "open-label",
  trackingCarrier: "tracking-carrier",
  trackingNumber: "tracking-number",
  trackingSave: "tracking-save",
  cancelRefund: "cancel-refund",
  cancelConfirm: "cancel-confirm",
  // Returns & cancellations
  requestCard: "request-card",
  requestFault: "request-fault",
  requestApprove: "request-approve",
  requestDecline: "request-decline",
  requestRefund: "request-refund",
  // Auctions
  auctionNew: "auction-new",
  auctionTitle: "auction-title",
  auctionDates: "auction-dates",
  auctionAddProducts: "auction-add-products",
  auctionPick: "auction-pick",
  auctionPickAdd: "auction-pick-add",
  auctionBids: "auction-bids",
  auctionWhen: "auction-when",
  auctionSave: "auction-save",
  // Customer messages
  messageRow: "message-row",
  messageReply: "message-reply",
  messageSend: "message-send",
  // Discount codes
  discountNew: "discount-new",
  discountCode: "discount-code",
  discountPercent: "discount-percent",
  discountLimits: "discount-limits",
  discountSave: "discount-save",
  // Message at the top of the store
  announcementSwitch: "announcement-switch",
  announcementText: "announcement-text",
  announcementSave: "announcement-save",
  // Sales
  salesRange: "sales-range",
  salesCards: "sales-cards",
  salesChart: "sales-chart",
} as const

export type GuideTarget = (typeof G)[keyof typeof G]
