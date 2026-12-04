import * as migration_20261204_055545_initial from './20261204_055545_initial';

export const migrations = [
  {
    up: migration_20261204_055545_initial.up,
    down: migration_20261204_055545_initial.down,
    name: '20261204_055545_initial'
  },
];
