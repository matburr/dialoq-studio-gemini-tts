const seconds = ms => (ms / 1000).toFixed(3);
const normalise = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';

export function buildFilterGraph(cues) {
  if (!cues.length) return `[0:a]${normalise}[out]`;
  const parts = [`[0:a]${normalise},asplit=2[dlg][sc]`];
  cues.forEach((cue, index) => {
    const length = cue.endMs - cue.startMs;
    const fadeIn = Math.min(cue.fadeInMs, length / 2);
    const fadeOut = Math.min(cue.fadeOutMs, length / 2);
    const chain = [normalise, `atrim=0:${seconds(length)}`, 'asetpts=PTS-STARTPTS', `volume=${cue.volumeDb}dB`];
    if (fadeIn > 0) chain.push(`afade=t=in:st=0:d=${seconds(fadeIn)}`);
    if (fadeOut > 0) chain.push(`afade=t=out:st=${seconds(length - fadeOut)}:d=${seconds(fadeOut)}`);
    chain.push(`adelay=${cue.startMs}:all=1`);
    parts.push(`[${index + 1}:a]${chain.join(',')}[m${index}]`);
  });
  const labels = cues.map((_, index) => `[m${index}]`).join('');
  parts.push(cues.length === 1 ? `${labels}anull[music]` : `${labels}amix=inputs=${cues.length}:normalize=0:duration=longest[music]`);
  parts.push('[music][sc]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300:makeup=1[ducked]');
  parts.push('[dlg][ducked]amix=inputs=2:normalize=0:duration=first[out]');
  return parts.join(';');
}
