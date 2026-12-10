import {snapshot} from './lib/coin-psg.mjs';

export default async function handler() {
  await snapshot();
  return new Response(null,{status:204});
}

export const config = {schedule:'11 * * * *'};
