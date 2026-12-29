import { listingService } from "../../app/services/listingService.js";
import { assertListingAreaAllowedAsync } from "../services/restrictedAreaRulesService.js";

let installed = false;

export function installRestrictedAreaGuards() {
  if (installed) return;
  installed = true;

  const originalCreateListing = listingService.createListing.bind(listingService);

  listingService.createListing = async function guardedCreateListing(
    payload,
    options
  ) {
    await assertListingAreaAllowedAsync(payload, "add");
    return originalCreateListing(payload, options);
  };

  const originalUpdateListing = listingService.updateListing.bind(listingService);

  listingService.updateListing = async function guardedUpdateListing(
    listingId,
    patch
  ) {
    // نقل إعلان قائم إلى منطقة محظورة ممنوع كالنشر فيها.
    if (
      patch &&
      ("city" in patch || "district" in patch || "village" in patch || "location_detail" in patch)
    ) {
      await assertListingAreaAllowedAsync(patch, "add");
    }
    return originalUpdateListing(listingId, patch);
  };
}
