/**
 * A card counts as a land by its front face. Modal double-faced cards such as "Sorcery // Land" are spells for
 * deck counts, and manlands such as "Land Creature" are lands. The backend's CardTags.isLand follows the same rule.
 */
export function frontFace(typeLine: string | null | undefined): string {
    return (typeLine ?? '').toLowerCase().split('//')[0];
}

export function isLandType(typeLine: string | null | undefined): boolean {
    return frontFace(typeLine).includes('land');
}
