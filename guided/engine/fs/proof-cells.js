// One displayed proposition occupies consecutive children of #prop-list.
// A formula's own descendants never participate in row indexing.
export const proofColumns = 8;

export function proofCell(list, row, column = 0) {
    return list.children[row * proofColumns + column];
}
