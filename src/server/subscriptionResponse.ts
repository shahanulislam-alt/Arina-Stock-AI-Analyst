/** Public acknowledgement and status responses must never disclose approval tokens,
 * credentials, bank/transaction details, admin notes or other applicants' records. */
export function publicRequestSummary(r:{id:string;status:string;requestType?:string;submittedAt?:string}) {
  return {id:r.id,status:r.status,requestType:r.requestType,submittedAt:r.submittedAt};
}
export function stripSubscriptionSecrets<T extends object>(r:T):Omit<T,'passwordHash'|'authApprovalToken'>{
  const {passwordHash:_password,authApprovalToken:_token,...rest}=r as T & {passwordHash?:unknown;authApprovalToken?:unknown};
  return rest;
}
