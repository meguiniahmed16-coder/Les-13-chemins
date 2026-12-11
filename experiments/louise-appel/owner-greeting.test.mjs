import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ownerGreetingClip} from './owner-greeting.mjs';
import {readFile} from 'node:fs/promises';

test('le bonjour auteur est un enregistrement servi par le site, pas une synthèse',async()=>{
 const file=new URL('../..'+ownerGreetingClip.split('?')[0],import.meta.url);
 assert.match(ownerGreetingClip,/bonjour-pere\.mp3/);
 assert((await readFile(file)).length>0);
});
