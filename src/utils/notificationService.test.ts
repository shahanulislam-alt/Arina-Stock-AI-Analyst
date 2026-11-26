import test from 'node:test';
import assert from 'node:assert';
import {
  buildDailyAnalysisHtmlEmail,
  buildTelegramTestMessage,
  buildTelegramBreakoutAlert,
} from './notificationService.js';
import { buildMarketOverview, buildSeedDatabase } from '../data/dseSeedData.js';

test('buildDailyAnalysisHtmlEmail generates valid HTML and text with user email', () => {
  const companies = buildSeedDatabase();
  const overview = buildMarketOverview(companies);
  const emailData = buildDailyAnalysisHtmlEmail(companies, overview, 'shahanul.islam@gmail.com');

  assert.ok(emailData.subject.includes('[DSE Smart Analyst AI]'));
  assert.ok(emailData.html.includes('shahanul.islam@gmail.com'));
  assert.ok(emailData.html.includes('Dhaka Stock Exchange (DSE)'));
  assert.ok(emailData.html.includes('Top Qualified Swing Setups'));
  assert.ok(emailData.text.includes('shahanul.islam@gmail.com'));
  assert.ok(emailData.text.includes('DSEX Index:'));
});

test('buildTelegramTestMessage formats message with phone and chat ID', () => {
  const msg = buildTelegramTestMessage('123456789', '+8801913509446');
  assert.ok(msg.includes('DSE SMART ANALYST AI'));
  assert.ok(msg.includes('+8801913509446'));
  assert.ok(msg.includes('123456789'));
});

test('buildTelegramBreakoutAlert contains price, ticker and targets', () => {
  const companies = buildSeedDatabase();
  const sample = companies[0];
  const alert = buildTelegramBreakoutAlert(sample);
  assert.ok(alert.includes(sample.tradingCode));
  assert.ok(alert.includes('BDT'));
  assert.ok(alert.includes('Target 1'));
});
