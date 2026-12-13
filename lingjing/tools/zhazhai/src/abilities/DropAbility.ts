import { BirdType } from "../types/BirdType";
import { BaseBirdAbility } from "./BirdAbility";
import type { BirdAbilityContext } from "../types/BirdAbilityContext";

/** 砸寨 土墙 (讲堂 · 草人): a tap in flight stops its run and drops it straight down, faster — 「土墙不打人，挡人，也挤人」:
    a wall of earth coming down on what stands under it. Nothing is spawned; the clod's own weight does the work. */
export class DropAbility extends BaseBirdAbility {
  public readonly birdType = BirdType.EARTH;

  public activate(context: BirdAbilityContext): void {
    const img = context.bird.getMatterImage();
    if (!img?.body) return;
    const v = img.body.velocity;
    const speed = Math.hypot(v.x, v.y) * (context.config.abilityMultiplier ?? 1.6);
    img.setVelocity(0, Math.max(v.y, 0) + speed);
  }
}
