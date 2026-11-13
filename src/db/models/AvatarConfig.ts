import { Model } from '@nozbe/watermelondb';
import { field, date } from '@nozbe/watermelondb/decorators';

export interface AvatarEquipped {
  skinTone: string;
  hairId: string;
  topId: string;
  bottomId: string;
  shoesId: string;
  glassesId: string;
  accessoryId: string;
}

export default class AvatarConfig extends Model {
  static table = 'avatar_config';

  @field('skin_tone')       skinTone!: string;
  @field('hair_id')         hairId!: string;
  @field('top_id')          topId!: string;
  @field('bottom_id')       bottomId!: string;
  @field('shoes_id')        shoesId!: string;
  /** Empty string = no glasses equipped. */
  @field('glasses_id')      glassesId!: string;
  /** Empty string = no accessory equipped. */
  @field('accessory_id')    accessoryId!: string;
  /**
   * JSON array of unlocked part IDs, e.g. '["hair_02","top_05","glasses_01"]'.
   * Parse/stringify via the helpers below.
   */
  @field('unlocked_parts')  _unlockedParts!: string;

  @date('updated_at') updatedAt!: Date;

  get unlockedParts(): string[] {
    try {
      return JSON.parse(this._unlockedParts) as string[];
    } catch {
      return [];
    }
  }

  isUnlocked(partId: string): boolean {
    return this.unlockedParts.includes(partId);
  }

  /** Returns all currently equipped parts as a plain object. */
  get equipped(): AvatarEquipped {
    return {
      skinTone:    this.skinTone,
      hairId:      this.hairId,
      topId:       this.topId,
      bottomId:    this.bottomId,
      shoesId:     this.shoesId,
      glassesId:   this.glassesId,
      accessoryId: this.accessoryId,
    };
  }

  async unlockPart(partId: string): Promise<void> {
    const current = this.unlockedParts;
    if (current.includes(partId)) return;
    await this.update((cfg) => {
      cfg._unlockedParts = JSON.stringify([...current, partId]);
    });
  }
}
