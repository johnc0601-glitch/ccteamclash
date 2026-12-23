'use client';

import {useState} from 'react';
import {signed, summarizeTeam, teamAccentForeground, type TeamRewindSnapshot} from './teamRewindSnapshot';
import styles from './teamRewind.module.css';

export function TeamRewindShare({profile}: {profile: TeamRewindSnapshot}) {
  const [message, setMessage] = useState('');
  function download() {
    const summary = summarizeTeam(profile);
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) { setMessage('Image export is unavailable in this browser.'); return; }
    const fg = '#fff6e3';
    ctx.fillStyle = "#000000"; ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = profile.primaryColor; ctx.fillRect(0, 0, 1080, 355);
    ctx.fillStyle = teamAccentForeground(profile.primaryColor);
    ctx.font = 'bold 32px Arial'; ctx.fillText('CCTEAMCLASH / FIRST HALF', 64, 80, 952);
    ctx.font = '900 104px Arial'; ctx.fillText(profile.name.toUpperCase(), 58, 215, 960);
    ctx.font = 'bold 42px Arial'; ctx.fillText(profile.headline, 64, 295, 952);
    ctx.fillStyle = fg; ctx.font = '900 204px Arial'; ctx.fillText(summary.record, 58, 567, 960);
    ctx.font = 'bold 31px Arial'; ctx.fillText('TEAM RECORD', 68, 615);
    const rows = [
      [summary.pointShare.toFixed(1) + '%', 'OFFICIAL MATCH POINT SHARE'],
      [String(profile.uniquePlayers), 'PLAYERS WITH RECORDED RESULTS'],
      [signed(summary.aboveExpected), 'CI-RATED POINTS VS. EXPECTATION'],
      [signed(profile.netCi), 'NET TEAM CI MOVEMENT'],
    ] as const;
    rows.forEach(([value, label], index) => {
      const y = 744 + index * 110;
      ctx.strokeStyle = '#6b6b6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(64, y - 72); ctx.lineTo(1016, y - 72); ctx.stroke();
      ctx.fillStyle = fg; ctx.font = '900 62px Arial'; ctx.fillText(value, 64, y, 350);
      ctx.font = 'bold 25px Arial'; ctx.fillText(label, 440, y - 5, 576);
    });
    ctx.fillStyle = profile.primaryColor; ctx.fillRect(64, 1140, 476, 8);
    ctx.fillStyle = profile.secondaryColor; ctx.fillRect(540, 1140, 476, 8);
    ctx.fillStyle = fg;
    ctx.font = 'bold 30px Arial'; ctx.fillText(profile.spotlight.name + '  /  ' + signed(profile.spotlight.gain) + ' CI', 64, 1200, 952);
    ctx.font = '23px Arial'; ctx.fillText('DEC 14, 2026 SNAPSHOT  ·  CCTEAMCLASH.COM', 64, 1285, 952);
    canvas.toBlob(blob => {
      if (!blob) { setMessage('Image export was unsuccessful.'); return; }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'clash-rewind-' + profile.slug + '-first-half.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      setMessage('Team share card prepared.');
    }, 'image/png');
  }
  return <div className={styles.share}><button type="button" onClick={download}>Download {profile.name} share card ↓</button><span role="status">{message}</span></div>;
}
