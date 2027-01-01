import {putAll} from './db.mjs';
import {makeSnapshot,editsByPartner} from '../core/contract-memory.mjs';
/** Save the results of a whole batch in one write. */
export async function rememberCalculations(data,rows,patches){const partners=editsByPartner(patches);await putAll('recordSnapshots',await Promise.all(rows.map(row=>makeSnapshot(data,row,patches,partners))));}
