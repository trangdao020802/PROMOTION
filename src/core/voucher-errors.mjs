// Errors after which a bulk read skips only this Giftcode and continues, and
// after which the editor may fill a pending guess from the code name.
export const SKIPPABLE_VOUCHER_ERRORS=Object.freeze(['timeout','hub_timeout','hub_busy','hub_unavailable','hub_frame_unavailable']);
export const skippableVoucherError=code=>SKIPPABLE_VOUCHER_ERRORS.includes(code)||/^voucher_/.test(code??'');
