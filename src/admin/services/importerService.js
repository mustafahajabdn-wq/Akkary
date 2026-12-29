import {
  attachImportedImages,
  importListingRow as importListingRowBase,
  uploadImportedImage,
} from "./adminService.js";
import { reportImportedListingSuccess, withAreaReview } from "../../shared/utils/restrictedAreas.js";
import { assertListingAreaAllowedAsync } from "../../shared/services/restrictedAreaRulesService.js";

export { attachImportedImages, uploadImportedImage };

function hasAreaReview(listing) {
  const extra = listing?.extra_fields;
  if (!extra || typeof extra !== "object") return false;
  const value = extra.area_review;
  return value === true || (typeof value === "string" && value.trim() !== "");
}

export async function importListingRow(listing) {
  // الفحص يسبق استدعاء الإدخال الفعلي، لذلك لا يصل الإعلان المحظور إلى Supabase.
  const review = await assertListingAreaAllowedAsync(listing, "import");

  // المشبوه — موسوماً في الملف أو مكتشفاً من المصدر الموحد — لا يُنشر
  // تلقائياً مهما قال الملف: يدخل معلقاً بانتظار اعتماد الإدارة.
  const areaReview = hasAreaReview(listing) || Boolean(review);
  const row = areaReview
    ? { ...withAreaReview(listing, review || { area: listing.extra_fields.area_review }), status: "active", admin_status: "pending" }
    : listing;

  const result = await importListingRowBase(row);
  reportImportedListingSuccess(row);
  if (result && typeof result === "object") {
    result._areaReviewPending = areaReview;
  }
  return result;
}
