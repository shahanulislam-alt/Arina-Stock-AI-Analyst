import test from 'node:test';
import assert from 'node:assert/strict';
import {requiresAdmin,validAdminToken,validAdminPassword,issueAdminSession,verifyAdminSession,readAdminCookie,ADMIN_COOKIE,ADMIN_SESSION_SECONDS} from './adminAccess.js';
import {publicRequestSummary,stripSubscriptionSecrets} from './subscriptionResponse.js';
test('administrative mutations and private reads require authorization',()=>{for(const [method,path] of [['GET','/api/subscription/requests'],['POST','/api/subscription/manual-approve'],['GET','/api/subscription/approve-by-link'],['DELETE','/api/subscription/request/123'],['POST','/api/email/config'],['GET','/api/notifications/overview'],['POST','/api/dse/upload-csv'],['POST','/api/schedule/run']])assert.equal(requiresAdmin(method,path),true);assert.equal(requiresAdmin('GET','/api/subscription/status'),false);assert.equal(requiresAdmin('POST','/api/subscription/request'),false);assert.equal(requiresAdmin('GET','/api/dse/data'),false);});
test('admin token fails closed when absent, short, or incorrect',()=>{const token='x'.repeat(64);assert.equal(validAdminToken(undefined,token),false);assert.equal(validAdminToken('short','short'),false);assert.equal(validAdminToken(token,undefined),false);assert.equal(validAdminToken(token,'y'.repeat(64)),false);assert.equal(validAdminToken(token,token),true);});
test('public subscription acknowledgement never returns private details',()=>{const record={id:'test',status:'PENDING',requestType:'SIGNUP',passwordHash:'dummy',authApprovalToken:'dummy',email:'example@example.invalid',transactionId:'private'};const result=publicRequestSummary(record);assert.equal(result.id,'test');assert.equal('email' in result,false);assert.equal('authApprovalToken' in result,false);assert.equal('passwordHash' in result,false);assert.equal('transactionId' in result,false);assert.equal('passwordHash' in stripSubscriptionSecrets(record),false);});

test('administrator session requires a configured private password and signing key',()=>{
 const key='k'.repeat(64),password='p'.repeat(24),email='admin@arinaplatform.com',now=Date.parse('2026-12-09T10:00:00Z');
 assert.equal(validAdminPassword(password,'wrong'),false);
 assert.equal(validAdminPassword(password,password),true);
 assert.equal(issueAdminSession(email,key,undefined,now),null);
 assert.equal(issueAdminSession('person@example.invalid',key,password,now),null);
 const session=issueAdminSession(email,key,password,now)!;
 assert.equal(verifyAdminSession(session,key,password,now),email);
 assert.equal(verifyAdminSession(session.slice(0,-1)+(session.endsWith('0')?'1':'0'),key,password,now),null);
 assert.equal(verifyAdminSession(session,key,'q'.repeat(24),now),null);
 assert.equal(verifyAdminSession(session,key,password,now+ADMIN_SESSION_SECONDS*1000),null);
 assert.equal(readAdminCookie('other=value; '+ADMIN_COOKIE+'='+session),session);
});

test('administrator accepts ten-character private passwords but rejects shorter ones',()=>{
 const key='k'.repeat(64),password='Ab9!cd3#Ef',email='admin@arinaplatform.com';
 assert.equal(password.length,10);
 assert.equal(validAdminPassword(password,password),true);
 assert.equal(validAdminPassword(password,'incorrect!'),false);
 assert.equal(validAdminPassword(password.slice(1),password.slice(1)),false);
 const session=issueAdminSession(email,key,password)!;
 assert.ok(session);
 assert.equal(verifyAdminSession(session,key,password),email);
 assert.equal(issueAdminSession(email,key,password.slice(1)),null);
});

test('preview protects cost-bearing and heavy analysis endpoints with administrator sessions',()=>{
 for(const p of ['/api/dse/sync-live','/api/dse/ai-market-summary','/api/dse/ai-olhc-deep-dive','/api/dse/chatgpt-olhc-deep-dive','/api/dse/quantum-backtest','/api/ai/quantum-explain','/api/ai/compare-stock','/api/gemini/analyze-stock','/api/chatgpt/analyze-stock'])assert.equal(requiresAdmin('POST',p),true);
 assert.equal(requiresAdmin('GET','/api/dse/data'),false);
});
