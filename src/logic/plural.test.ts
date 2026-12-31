import { describe, expect, it } from 'vitest';
import { countLabel } from './plural';

describe('countLabel', () => {
    it.each([
        [1, 'plugin assembly', '1 plugin assembly'],
        [2, 'plugin assembly', '2 plugin assemblies'],
        [2, 'key', '2 keys'],
        [2, 'process', '2 processes'],
        [2, 'index', '2 indexes'],
        [2, 'entity relationship relationships', '2 entity relationship relationships'],
        [7, 'table', '7 tables'],
    ])('%i %s', (count, label, expected) => {
        expect(countLabel(count, label)).toBe(expected);
    });
});
