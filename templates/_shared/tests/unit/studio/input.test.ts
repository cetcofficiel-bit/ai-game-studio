import { beforeEach, describe, expect, it } from 'vitest';
import { ActionInput } from '../../../src/studio/input';

let input: ActionInput<'left' | 'right' | 'jump'>;
beforeEach(() => {
  input = new ActionInput({ left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight'], jump: ['Space'] });
});

describe('ActionInput', () => {
  it('garde l’action active tant qu’une de ses touches reste enfoncée', () => {
    input.keyDown('ArrowLeft');
    input.keyDown('KeyA');
    input.keyUp('ArrowLeft');
    expect(input.isDown('left')).toBe(true);
    input.keyUp('KeyA');
    expect(input.isDown('left')).toBe(false);
  });

  it('signale chaque appui une seule fois, même relâché avant la lecture', () => {
    input.keyDown('Space');
    input.keyUp('Space');
    expect(input.consumePressed('jump')).toBe(true);
    expect(input.consumePressed('jump')).toBe(false);
  });

  it('ignore la répétition automatique du clavier', () => {
    input.keyDown('Space');
    input.consumePressed('jump');
    input.keyDown('Space', true);
    expect(input.consumePressed('jump')).toBe(false);
  });

  it('annule deux directions opposées', () => {
    input.keyDown('ArrowLeft');
    expect(input.axis('left', 'right')).toBe(-1);
    input.setVirtual('right', true);
    expect(input.axis('left', 'right')).toBe(0);
  });

  it('oublie tout à la perte de focus', () => {
    input.keyDown('ArrowLeft');
    input.setVirtual('jump', true);
    input.clear();
    expect(input.isDown('left')).toBe(false);
    expect(input.consumePressed('jump')).toBe(false);
  });

  it('indique les touches non utilisées pour laisser agir le navigateur', () => {
    expect(input.keyDown('F5')).toBe(false);
  });
});
