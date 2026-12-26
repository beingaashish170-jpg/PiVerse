import { describe, expect, it } from 'vitest';
import { parseInviteArgs } from '../src/scripts/inviteArgs.js';

describe('npm run admin:invite arguments', () => {
  it('takes the email alone as an admin invite', () => {
    expect(parseInviteArgs(['a@example.com'])).toEqual({ address: 'a@example.com', role: 'admin' });
  });
  it('takes --role before or after the email', () => {
    expect(parseInviteArgs(['a@example.com', '--role', 'editor'])).toEqual({ address: 'a@example.com', role: 'editor' });
    expect(parseInviteArgs(['--role', 'reviewer', 'a@example.com'])).toEqual({ address: 'a@example.com', role: 'reviewer' });
  });
  it('does not mistake the role for the email', () => {
    expect(parseInviteArgs(['--role', 'editor']).address).toBeUndefined();
  });
});

describe('npm run admin:invite rejects what it does not understand', () => {
  it('reads --role=editor', () => {
    expect(parseInviteArgs(['a@example.com', '--role=editor'])).toEqual({ address: 'a@example.com', role: 'editor' });
  });
  it('gives no role for an unknown option, so the command stops', () => {
    expect(parseInviteArgs(['a@example.com', '--rol', 'editor']).role).toBe('');
  });
});
