import * as D from 'react/jsx-dev-runtime';
import type { ElementType, Key } from 'react';
import { props } from './jsx-runtime';

export type { JSX } from 'react/jsx-runtime';
export const Fragment = D.Fragment;
type Dev = { jsxDEV: (...a: unknown[]) => unknown };
export const jsxDEV = (type: ElementType, p: object, key: Key | undefined, ...resto: unknown[]) => (D as unknown as Dev).jsxDEV(type, props(type, p as Record<string, unknown>), key, ...resto);
