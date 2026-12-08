import { WorkerEntrypoint } from 'cloudflare:workers';
import { pilotVoice } from '../experiments/louise-appel/provider.mjs';
export { default } from './worker.mjs';
export class LouiseVoice extends WorkerEntrypoint {
  synthesize(answer) { return pilotVoice(this.env,answer); }
}
