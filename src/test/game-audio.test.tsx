import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { updateSensory } from "@/lib/sensory";
import { useGameAudio } from "@/components/game/useGameAudio";

function createAudioContextMock() {
  const oscillator = {
    type: "sine",
    frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(),
    start: vi.fn(),
    stop: vi.fn(),
  };
  const gain = {
    gain: {
      setValueAtTime: vi.fn(),
      exponentialRampToValueAtTime: vi.fn(),
    },
    connect: vi.fn(),
  };
  const context = {
    state: "running",
    currentTime: 1,
    destination: {},
    createOscillator: vi.fn(() => oscillator),
    createGain: vi.fn(() => gain),
    resume: vi.fn(),
    close: vi.fn(),
  };
  return { context, oscillator, gain };
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  updateSensory({ soundOn: true, calmMode: false });
  delete (window as Window & { AudioContext?: typeof AudioContext }).AudioContext;
});

describe("game sound-effects preference", () => {
  it("does not create or play audio while sound effects are off", () => {
    const { context } = createAudioContextMock();
    const AudioContextMock = vi.fn(function (this: AudioContext) {
      Object.assign(this, context);
    });
    Object.defineProperty(window, "AudioContext", { configurable: true, value: AudioContextMock });
    updateSensory({ soundOn: false });

    const { result } = renderHook(() => useGameAudio());
    act(() => {
      result.current.warmUpAudio();
      result.current.playTapSound();
      result.current.playStartSound();
      result.current.playCelebrationSound();
      result.current.playHitSound();
      result.current.playMissSound();
      result.current.playPopSound();
    });

    expect(AudioContextMock).not.toHaveBeenCalled();
    expect(context.createOscillator).not.toHaveBeenCalled();
  });

  it("plays a tone when sound effects are enabled", () => {
    const { context, oscillator } = createAudioContextMock();
    const AudioContextMock = vi.fn(function (this: AudioContext) {
      Object.assign(this, context);
    });
    Object.defineProperty(window, "AudioContext", { configurable: true, value: AudioContextMock });
    updateSensory({ soundOn: true });

    const { result } = renderHook(() => useGameAudio());
    act(() => result.current.playTapSound());

    expect(AudioContextMock).toHaveBeenCalledTimes(1);
    expect(context.createOscillator).toHaveBeenCalledTimes(1);
    expect(oscillator.start).toHaveBeenCalledWith(1);
  });

  it("does not play queued tones after sound effects are muted", () => {
    vi.useFakeTimers();
    const { context } = createAudioContextMock();
    const AudioContextMock = vi.fn(function (this: AudioContext) {
      Object.assign(this, context);
    });
    Object.defineProperty(window, "AudioContext", { configurable: true, value: AudioContextMock });
    updateSensory({ soundOn: true });

    const { result } = renderHook(() => useGameAudio());
    act(() => result.current.playStartSound());
    expect(context.createOscillator).toHaveBeenCalledTimes(1);

    act(() => updateSensory({ soundOn: false }));
    act(() => vi.advanceTimersByTime(100));

    expect(context.createOscillator).toHaveBeenCalledTimes(1);
  });

  it("clears queued tones when the audio hook unmounts", () => {
    vi.useFakeTimers();
    const { context } = createAudioContextMock();
    const AudioContextMock = vi.fn(function (this: AudioContext) {
      Object.assign(this, context);
    });
    Object.defineProperty(window, "AudioContext", { configurable: true, value: AudioContextMock });
    updateSensory({ soundOn: true });

    const { result, unmount } = renderHook(() => useGameAudio());
    act(() => result.current.playStartSound());
    expect(context.createOscillator).toHaveBeenCalledTimes(1);

    unmount();
    act(() => vi.advanceTimersByTime(100));

    expect(context.createOscillator).toHaveBeenCalledTimes(1);
  });

  it("respects a mute change without remounting the audio hook", () => {
    const { context } = createAudioContextMock();
    const AudioContextMock = vi.fn(function (this: AudioContext) {
      Object.assign(this, context);
    });
    Object.defineProperty(window, "AudioContext", { configurable: true, value: AudioContextMock });
    updateSensory({ soundOn: true });

    const { result } = renderHook(() => useGameAudio());
    act(() => result.current.playTapSound());
    expect(context.createOscillator).toHaveBeenCalledTimes(1);

    act(() => updateSensory({ soundOn: false }));
    act(() => result.current.playTapSound());
    expect(context.createOscillator).toHaveBeenCalledTimes(1);
  });
});
