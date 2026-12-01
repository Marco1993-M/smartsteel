export const AFGRI_CULLINAN_REFERRAL = "afgri-cullinan"
export const AFGRI_CULLINAN_BRANCH = "afgri-420"

// Sales staff can work their own opportunities and QR enquiries from this branch.
export function scopePartnerOpportunities(query, membership, requireOwner = false) {
  const isCullinan = membership.partner_organizations.key === "afgri"
    && membership.primary_branch_id === AFGRI_CULLINAN_BRANCH
  const referral = `and(membership_id.is.null,origin_branch_id.eq.${AFGRI_CULLINAN_BRANCH})`
  if (requireOwner || membership.role === "salesperson") {
    return isCullinan
      ? query.or(`membership_id.eq.${membership.id},${referral}`)
      : query.eq("membership_id", membership.id)
  }
  return query
}
