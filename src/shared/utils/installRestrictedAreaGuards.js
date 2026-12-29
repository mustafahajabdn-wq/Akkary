import {
  fetchListingRow,
  listingService,
} from "../../app/services/listingService.js";
import { assertListingAreaAllowedAsync } from "../services/restrictedAreaRulesService.js";
import { withAreaReview } from "./restrictedAreas.js";

let installed = false;

const LOCATION_FIELDS = ["city", "district", "village", "location_detail"];

export function installRestrictedAreaGuards() {
  if (installed) return;
  installed = true;

  const originalCreateListing = listingService.createListing.bind(listingService);

  listingService.createListing = async function guardedCreateListing(
    payload,
    options
  ) {
    const review = await assertListingAreaAllowedAsync(payload, "add");
    // المشبوه يدخل معلقاً موسوماً area_review، لا منشوراً مباشرة.
    if (review) {
      return originalCreateListing(withAreaReview(payload, review), {
        ...(options || {}),
        adminStatus: "pending",
      });
    }
    return originalCreateListing(payload, options);
  };

  const originalUpdateListing = listingService.updateListing.bind(listingService);

  listingService.updateListing = async function guardedUpdateListing(
    listingId,
    patch
  ) {
    // نقل إعلان قائم إلى منطقة محظورة ممنوع كالنشر فيها. الرقعة قد تكون
    // جزئية (حي فقط أو مدينة فقط)، فتُدمج مع موقع الإعلان الحالي قبل الفحص
    // حتى لا يفلت نقلٌ يغيّر حقلاً واحداً من حقول الموقع.
    if (
      patch &&
      LOCATION_FIELDS.some((field) => field in patch)
    ) {
      const missing = LOCATION_FIELDS.some((field) => !(field in patch));
      const current = await fetchListingRow(listingId).catch(() => null);
      const review = await assertListingAreaAllowedAsync(
        { ...(current || {}), ...patch },
        "add"
      );
      if (review) {
        const annotated = withAreaReview(
          { ...(current || {}), ...patch },
          review
        );
        patch = {
          ...patch,
          admin_status: "pending",
          extra_fields: annotated.extra_fields,
        };
      }
    }
    return originalUpdateListing(listingId, patch);
  };

  const originalActivateListing =
    listingService.activateListing.bind(listingService);

  listingService.activateListing = async function guardedActivateListing(
    listingId
  ) {
    // مسودة أُنشئت قبل حظر منطقتها لا تُفعَّل بعد الحظر.
    const current = await fetchListingRow(listingId).catch(() => null);
    if (current) {
      const review = await assertListingAreaAllowedAsync(current, "add");
      if (review && current.admin_status === "approved") {
        const annotated = withAreaReview(current, review);
        await originalUpdateListing(listingId, {
          admin_status: "pending",
          extra_fields: annotated.extra_fields,
        });
      }
    }
    return originalActivateListing(listingId);
  };
}
