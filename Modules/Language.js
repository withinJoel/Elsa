function getElsaValueType(input) {
    const value = input.trim();
    if (!value) return 'Usage: type:<value>';

    let parsed;
    try {
        parsed = JSON.parse(value);
    } catch {
        return 'String';
    }

    if (parsed === null) return 'Null';
    if (Array.isArray(parsed)) return 'Array';
    if (typeof parsed === 'object') return 'Object';
    if (typeof parsed === 'boolean') return 'Boolean';
    if (typeof parsed === 'number') return 'Number';
    return 'String';
}

function getElsaUniqueItems(input) {
    const items = input.split(',').map(item => item.trim()).filter(Boolean);
    if (!items.length) return 'Usage: unique:<item>,<item>,...';
    return [...new Set(items)].join(',');
}

function getElsaRange(input) {
    const parts = input.split(':').map(part => part.trim());
    const usage = 'Usage: range:<start>:<end>[:<step>]';
    if ((parts.length !== 2 && parts.length !== 3) || parts.some(part => !/^[+-]?\d+$/.test(part))) return usage;

    const numbers = parts.map(Number);
    if (numbers.some(number => !Number.isSafeInteger(number))) return 'Range values must be safe integers.';

    const [start, end] = numbers;
    const step = numbers[2] ?? (start <= end ? 1 : -1);
    if (step === 0 || (start < end && step < 0) || (start > end && step > 0)) {
        return 'Range step must be nonzero and point toward the end.';
    }

    const first = BigInt(start);
    const last = BigInt(end);
    const increment = BigInt(step);
    const distance = first <= last ? last - first : first - last;
    const stride = increment < 0n ? -increment : increment;
    const count = distance / stride + 1n;
    if (count > 1000n) return 'Range is limited to 1000 values.';

    const values = [];
    for (let index = 0n; index < count; index++) values.push(String(first + index * increment));
    return values.join(', ');
}
