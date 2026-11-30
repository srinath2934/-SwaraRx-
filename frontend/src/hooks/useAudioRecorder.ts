import { useCallback, useEffect, useRef, useState } from "react";

const TARGET_SAMPLE_RATE = 16000;
const CHUNK_TARGET_SAMPLES = 1600; // ~100ms at 16kHz

const WORKLET_PROCESSOR_CODE = `
class SwaraRxPcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf = new Float32Array(2048);
    this._offset = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const ch = input[0];
    for (let i = 0; i < ch.length; i++) {
      this._buf[this._offset++] = ch[i];
      if (this._offset >= this._buf.length) {
        const out = this._buf.slice();
        this.port.postMessage(out, [out.buffer]);
        this._offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("swararx-pcm-capture", SwaraRxPcmProcessor);
`;

/**
 * Resample mono Float32 PCM from `srcRate` to 16000 Hz signed 16-bit little-endian PCM.
 * Performs actual linear interpolation resampling (never relabels sample rates).
 */
export function resampleTo16kHzInt16(input: Float32Array, srcRate: number): Int16Array {
  if (input.length === 0 || srcRate <= 0) {
    return new Int16Array(0);
  }
  const outputLength =
    srcRate === TARGET_SAMPLE_RATE
      ? input.length
      : Math.max(1, Math.round((input.length * TARGET_SAMPLE_RATE) / srcRate));
  const output = new Int16Array(outputLength);
  const ratio = outputLength > 1 ? (input.length - 1) / (outputLength - 1) : 0;

  for (let i = 0; i < outputLength; i += 1) {
    const pos = srcRate === TARGET_SAMPLE_RATE ? i : i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const s0 = input[idx] ?? 0;
    const s1 = input[Math.min(idx + 1, input.length - 1)] ?? s0;
    const sample = Math.max(-1, Math.min(1, s0 + (s1 - s0) * frac));
    output[i] = sample < 0 ? Math.round(sample * 32768) : Math.round(sample * 32767);
  }
  return output;
}

export function computeNormalizedRms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sumSq += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSq / samples.length);
  return Math.min(1, rms * 5.5);
}

export interface AudioInputDevice {
  deviceId: string;
  label: string;
}

export interface AudioDiagnostics {
  trackCount: number;
  trackReadyState: string;
  audioContextState: string;
  audioFrameCount: number;
  audioFramesNonEmpty: number;
  peakSample: number;
  rmsLevel: number;
  pcmChunkCount: number;
  pcmBytesSent: number;
}

interface UseAudioRecorderOptions {
  onAudioChunk: (pcm16Buffer: ArrayBuffer) => void;
  onDeviceError: (message: string) => void;
}

export function useAudioRecorder({ onAudioChunk, onDeviceError }: UseAudioRecorderOptions) {
  const [levels, setLevels] = useState<number[]>(() => Array(20).fill(0.08));
  const [devices, setDevices] = useState<AudioInputDevice[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");
  const [activeDeviceLabel, setActiveDeviceLabel] = useState<string>("");
  const [signalDetected, setSignalDetected] = useState<boolean>(false);
  const [diagnostics, setDiagnostics] = useState<AudioDiagnostics>({
    trackCount: 0,
    trackReadyState: "none",
    audioContextState: "none",
    audioFrameCount: 0,
    audioFramesNonEmpty: 0,
    peakSample: 0,
    rmsLevel: 0,
    pcmChunkCount: 0,
    pcmBytesSent: 0,
  });
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<AudioWorkletNode | ScriptProcessorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const pendingSamplesRef = useRef<number[]>([]);
  const activeRef = useRef(false);
  const diagRef = useRef<AudioDiagnostics>(diagnostics);

  const cleanup = useCallback(() => {
    activeRef.current = false;
    pendingSamplesRef.current = [];
    if (processorRef.current) {
      processorRef.current.disconnect();
      if ("onaudioprocess" in processorRef.current) {
        processorRef.current.onaudioprocess = null;
      } else {
        processorRef.current.port.onmessage = null;
      }
      processorRef.current = null;
    }
    if (gainRef.current) {
      gainRef.current.disconnect();
      gainRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setLevels(Array(20).fill(0.08));
  }, []);

  useEffect(() => cleanup, [cleanup]);

  const refreshDevices = useCallback(async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === "audioinput" && Boolean(d.deviceId))
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
        }));
      setDevices(inputs);
      setSelectedDeviceId((prev) => {
        if (prev) return prev;
        const preferred = inputs.find(
          (d) =>
            d.deviceId !== "default" &&
            d.deviceId !== "communications" &&
            !/ai noise-cancelling|stereo mix|virtual/i.test(d.label) &&
            /microphone array|mic|headset|usb|bluetooth/i.test(d.label)
        );
        return preferred ? preferred.deviceId : "";
      });
    } catch {
      // Ignore device enumeration errors
    }
  }, []);

  useEffect(() => {
    void refreshDevices();
    if (navigator.mediaDevices && "addEventListener" in navigator.mediaDevices) {
      navigator.mediaDevices.addEventListener("devicechange", refreshDevices);
      return () => navigator.mediaDevices.removeEventListener("devicechange", refreshDevices);
    }
    return undefined;
  }, [refreshDevices]);

  const start = useCallback(async (): Promise<boolean> => {
    cleanup();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onDeviceError("Browser microphone capture API is unavailable in this browser.");
      return false;
    }

    try {
      // Create & resume AudioContext synchronously inside user gesture before awaiting getUserMedia.
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      let stream = await navigator.mediaDevices.getUserMedia({
        audio: selectedDeviceId ? { deviceId: { exact: selectedDeviceId } } : true,
      });

      // Now that permission is granted, enumerate devices with real labels.
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === "audioinput" && Boolean(d.deviceId))
        .map((d, i) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${i + 1}`,
        }));
      setDevices(inputs);

      let audioTrack = stream.getAudioTracks()[0];
      if (!audioTrack) {
        cleanup();
        onDeviceError("No active microphone device found.");
        return false;
      }

      // If System Default opened a known silent virtual driver (e.g. ASUS AI Noise-cancelling),
      // immediately switch to a real hardware mic in the same capture start.
      if (!selectedDeviceId && /ai noise-cancelling|stereo mix|virtual/i.test(audioTrack.label || "")) {
        const hardwareMic = inputs.find(
          (d) =>
            d.deviceId !== "default" &&
            d.deviceId !== "communications" &&
            !/ai noise-cancelling|stereo mix|virtual/i.test(d.label) &&
            /microphone array|mic|headset|usb|bluetooth/i.test(d.label)
        );
        if (hardwareMic) {
          for (const t of stream.getTracks()) t.stop();
          stream = await navigator.mediaDevices.getUserMedia({
            audio: { deviceId: { exact: hardwareMic.deviceId } },
          });
          setSelectedDeviceId(hardwareMic.deviceId);
          audioTrack = stream.getAudioTracks()[0];
        }
      }
      setActiveDeviceLabel(audioTrack.label || "System Default Microphone");
      setSignalDetected(false);

      audioTrack.onended = () => {
        if (activeRef.current) {
          cleanup();
          onDeviceError("Microphone disconnected during recording. Existing draft was preserved.");
        }
      };

      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const initDiag: AudioDiagnostics = {
        trackCount: stream.getAudioTracks().length,
        trackReadyState: audioTrack.muted ? `${audioTrack.readyState}(muted)` : audioTrack.readyState,
        audioContextState: ctx.state,
        audioFrameCount: 0,
        audioFramesNonEmpty: 0,
        peakSample: 0,
        rmsLevel: 0,
        pcmChunkCount: 0,
        pcmBytesSent: 0,
      };
      diagRef.current = initDiag;
      setDiagnostics(initDiag);

      const source = ctx.createMediaStreamSource(stream);
      const muteGain = ctx.createGain();
      muteGain.gain.value = 0;

      streamRef.current = stream;
      sourceRef.current = source;
      gainRef.current = muteGain;
      activeRef.current = true;

      const handlePcmFrame = (channelData: Float32Array) => {
        if (!activeRef.current) return;
        const level = computeNormalizedRms(channelData);
        if (level > 0.01) {
          setSignalDetected(true);
        }
        setLevels((prev) => [...prev.slice(1), Math.max(0.08, level)]);

        const pcm16 = resampleTo16kHzInt16(channelData, ctx.sampleRate);
        let framePeak = 0;
        for (let i = 0; i < pcm16.length; i += 1) {
          const absVal = Math.abs(pcm16[i]);
          if (absVal > framePeak) framePeak = absVal;
          pendingSamplesRef.current.push(pcm16[i]);
        }

        diagRef.current = {
          ...diagRef.current,
          audioContextState: ctx.state,
          trackReadyState: audioTrack.muted ? `${audioTrack.readyState}(muted)` : audioTrack.readyState,
          audioFrameCount: diagRef.current.audioFrameCount + 1,
          audioFramesNonEmpty: diagRef.current.audioFramesNonEmpty + (framePeak > 0 ? 1 : 0),
          peakSample: Math.max(diagRef.current.peakSample, framePeak),
          rmsLevel: Number(level.toFixed(3)),
        };

        while (pendingSamplesRef.current.length >= CHUNK_TARGET_SAMPLES) {
          const slice = pendingSamplesRef.current.splice(0, CHUNK_TARGET_SAMPLES);
          const out = new Int16Array(slice);
          diagRef.current.pcmChunkCount += 1;
          diagRef.current.pcmBytesSent += out.byteLength;
          onAudioChunk(out.buffer);
        }

        if (diagRef.current.audioFrameCount === 1 || diagRef.current.audioFrameCount % 3 === 0) {
          setDiagnostics({ ...diagRef.current });
        }
      };

      if (ctx.audioWorklet && typeof AudioWorkletNode !== "undefined") {
        const blob = new Blob([WORKLET_PROCESSOR_CODE], { type: "application/javascript" });
        const workletUrl = URL.createObjectURL(blob);
        try {
          await ctx.audioWorklet.addModule(workletUrl);
        } finally {
          URL.revokeObjectURL(workletUrl);
        }
        const workletNode = new AudioWorkletNode(ctx, "swararx-pcm-capture");
        workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
          handlePcmFrame(event.data);
        };
        processorRef.current = workletNode;
        source.connect(workletNode);
        workletNode.connect(muteGain);
        muteGain.connect(ctx.destination);
      } else {
        const processor = ctx.createScriptProcessor(4096, 1, 1);
        processor.onaudioprocess = (event) => {
          handlePcmFrame(event.inputBuffer.getChannelData(0));
        };
        processorRef.current = processor;
        source.connect(processor);
        processor.connect(muteGain);
        muteGain.connect(ctx.destination);
      }
      return true;
    } catch (err) {
      cleanup();
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        onDeviceError("Microphone permission was denied. Allow microphone access in your browser and try again.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        onDeviceError("No microphone device detected. Connect a microphone and try again.");
      } else {
        onDeviceError("Unable to access microphone. Check browser audio permissions.");
      }
      return false;
    }
  }, [cleanup, onAudioChunk, onDeviceError, refreshDevices, selectedDeviceId]);

  const stop = useCallback(() => {
    if (activeRef.current && pendingSamplesRef.current.length > 0) {
      const remainder = new Int16Array(pendingSamplesRef.current.splice(0));
      diagRef.current.pcmChunkCount += 1;
      diagRef.current.pcmBytesSent += remainder.byteLength;
      onAudioChunk(remainder.buffer);
    }
    if (diagRef.current) {
      setDiagnostics({ ...diagRef.current });
    }
    cleanup();
  }, [cleanup, onAudioChunk]);

  return {
    levels,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    activeDeviceLabel,
    signalDetected,
    diagnostics,
    start,
    stop,
    cancel: cleanup,
  };
}
