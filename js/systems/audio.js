/**
 * Web Audio API Procedural Multi-Voice Rally & Single-Cylinder Diesel Sound Engine:
 * - Smoothly switches voice character between multi-cylinder rally exhaust and
 *   chugging single-cylinder diesel thump (`POWER TILLER`) + tire/gravel screech!
 */
window.MRC = window.MRC || {};

(function (MRC) {
  'use strict';

  function createAudioSystem() {
    const { clamp } = MRC.Math;
    let audioCtx = null, motorOsc = null, dieselLfo = null, dieselDepth = null, mFilt = null, motorGain = null, noiseGain = null, audioOn = false;

    function init() {
      if (audioCtx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();

      motorOsc = audioCtx.createOscillator(); motorOsc.type = 'sawtooth'; motorOsc.frequency.value = 320;
      mFilt = audioCtx.createBiquadFilter(); mFilt.type = 'bandpass'; mFilt.frequency.value = 880; mFilt.Q.value = 1.6;
      motorGain = audioCtx.createGain(); motorGain.gain.value = 0;

      // Single-cylinder diesel combustion chug LFO modulator (active when focusing POWER TILLER)
      dieselLfo = audioCtx.createOscillator(); dieselLfo.type = 'square'; dieselLfo.frequency.value = 12;
      dieselDepth = audioCtx.createGain(); dieselDepth.gain.value = 0;
      dieselLfo.connect(dieselDepth);
      dieselDepth.connect(motorGain.gain);
      dieselLfo.start();

      motorOsc.connect(mFilt); mFilt.connect(motorGain); motorGain.connect(audioCtx.destination); motorOsc.start();

      const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * 2, audioCtx.sampleRate), ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      const noise = audioCtx.createBufferSource(); noise.buffer = buf; noise.loop = true;
      const nFilt = audioCtx.createBiquadFilter(); nFilt.type = 'bandpass'; nFilt.frequency.value = 2100; nFilt.Q.value = 2.8;
      noiseGain = audioCtx.createGain(); noiseGain.gain.value = 0;
      noise.connect(nFilt); nFilt.connect(noiseGain); noiseGain.connect(audioCtx.destination); noise.start();
    }

    function toggle() {
      init();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
      audioOn = !audioOn;
      if (!audioOn && motorGain && noiseGain && dieselDepth) {
        motorGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
        dieselDepth.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
        noiseGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
      }
      return audioOn;
    }

    function update(isPlaying, maxSlip, anyGravel, speed, engineVoice) {
      if (!audioOn || !audioCtx || !motorOsc || !motorGain || !noiseGain) return;
      const now = audioCtx.currentTime, activeMul = isPlaying ? 1 : 0.12;
      const spdRatio = speed / 14.5;
      if (engineVoice === 'diesel') {
        motorOsc.frequency.setTargetAtTime((82 + maxSlip * 65) * spdRatio, now, 0.05);
        mFilt.frequency.setTargetAtTime(340, now, 0.06);
        dieselLfo.frequency.setTargetAtTime(clamp(8.5 + spdRatio * 9.5, 7, 22), now, 0.05);
        dieselDepth.gain.setTargetAtTime(0.022 * activeMul, now, 0.05);
        motorGain.gain.setTargetAtTime(0.036 * activeMul, now, 0.06);
      } else {
        motorOsc.frequency.setTargetAtTime((290 + maxSlip * 410) * spdRatio, now, 0.05);
        mFilt.frequency.setTargetAtTime(900, now, 0.06);
        dieselDepth.gain.setTargetAtTime(0, now, 0.05);
        motorGain.gain.setTargetAtTime(0.032 * activeMul, now, 0.06);
      }
      noiseGain.gain.setTargetAtTime(clamp((maxSlip + (anyGravel ? 0.35 : 0)) * 0.055, 0, 0.05) * activeMul, now, 0.06);
    }

    return { toggle, update, isOn: function () { return audioOn; } };
  }

  MRC.Audio = { createAudioSystem };
})(window.MRC);
