class HapticsEngine {
  private enabled = true;

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
  }

  private pulse(pattern: number | number[]): void {
    if (!this.enabled || !this.isSupported()) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration blocks prior to user gesture or unsupported browsers
    }
  }

  public flap(): void {
    this.pulse(10);
  }

  public coin(): void {
    this.pulse(14);
  }

  public score(): void {
    this.pulse(12);
  }

  public powerUp(): void {
    this.pulse([14, 24, 18]);
  }

  public shieldBreak(): void {
    this.pulse([30, 30, 40]);
  }

  public crash(): void {
    this.pulse([45, 30, 60]);
  }

  public click(): void {
    this.pulse(8);
  }
}

export const haptics = new HapticsEngine();
