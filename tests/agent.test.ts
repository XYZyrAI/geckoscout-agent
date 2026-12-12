import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildJupiterIntent,
  classifyAgentMission,
  extractSolanaAddresses,
} from '../src/lib/agent-engine.ts';

test('extractSolanaAddresses extracts valid base58 mints and ignores invalid strings', () => {
  const found = extractSolanaAddresses(
    'Deep dive JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN and ignore 0x12345'
  );
  assert.deepEqual(found, ['JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN']);
});

test('classifyAgentMission routes wallet, mint, new-launch, and news prompts accurately', () => {
  assert.equal(
    classifyAgentMission('Audit my wallet for thin risk', '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY').mission,
    'WALLET_AUDIT'
  );
  assert.equal(
    classifyAgentMission('Deep dive JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN').mission,
    'TOKEN_DEEP_DIVE'
  );
  assert.equal(
    classifyAgentMission('Show fresh new pool launches').mission,
    'NEW_LAUNCH_RADAR'
  );
  assert.equal(
    classifyAgentMission('Latest crypto news and top gainers').mission,
    'MARKET_CATALYSTS'
  );
});

test('buildJupiterIntent generates valid Jupiter swap URL', () => {
  const intent = buildJupiterIntent({
    inputMint: 'So11111111111111111111111111111111111111112',
    outputMint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    inputSymbol: 'SOL',
    outputSymbol: 'JUP',
    recommendedAction: 'SWAP_IN',
    rationale: 'Healthy pool',
  });
  assert.ok(intent.jupiterUrl.includes('jup.ag/swap/'));
  assert.equal(intent.label, 'SOL → JUP');
});
