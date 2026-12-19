import React, { useEffect, useRef, useState } from 'react';
import { HUD } from '@ui/HUD';
import { GlobeView } from '@render/GlobeView';
import { CountryDossier } from '@ui/CountryDossier';
import { ChokepointDossier } from '@ui/ChokepointDossier';
import { RightBriefingPanel } from '@ui/RightBriefingPanel';
import { ScenarioBar, type MainViewTab, type ZoomTier } from '@ui/ScenarioPicker';
import { TradeSankey } from '@ui/TradeSankey';
import { TradeMatrix } from '@ui/TradeMatrix';
import { DyadNetwork } from '@ui/DyadNetwork';
import { CausalModal } from '@ui/CausalModal';
import { audioEngine, type EventSoundId } from '@audio/engine';
import { useSimStore } from './store';

export const App: React.FC = () => {
  const {
    snapshot,
    history,
    speed,
    ready,
    error,
    selectedCountry,
    selectedChokepoint,
    selectedEventId,
    focusTarget,
    activeScenarioId,
    muted,
    ambientVolume,
    initWorker,
    setSpeed,
    loadScenario,
    selectCountry,
    selectChokepoint,
    selectEvent,
    focusCamera,
    step,
    intervene,
    toggleMute,
    setAmbientVolume,
  } = useSimStore();

  const [activeTab, setActiveTab] = useState<MainViewTab>('globe');
  const [zoomTier, setZoomTier] = useState<ZoomTier>('L0 GLOBAL');
  const playedEventIdsRef = useRef<Set<string>>(new Set());

  // Boot the worker on mount
  useEffect(() => {
    initWorker();
  }, [initWorker]);

  // M6: Initialize Web Audio on first user interaction
  useEffect(() => {
    const unlock = () => {
      audioEngine.init();
      audioEngine.setMuted(muted);
      audioEngine.setAmbientVolume(ambientVolume);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [muted, ambientVolume]);

  // M6: Play procedural event sounds when new causal events arrive
  useEffect(() => {
    if (!snapshot) return;
    if (snapshot.tick === 0) {
      playedEventIdsRef.current.clear();
      return;
    }

    let triggeredSound: EventSoundId | null = null;
    for (const ev of snapshot.recentEvents) {
      if (playedEventIdsRef.current.has(ev.id)) continue;
      playedEventIdsRef.current.add(ev.id);
      if (ev.tick !== snapshot.tick) continue;

      if (ev.category === 'shock') triggeredSound = 'closure_alarm';
      else if (ev.category === 'conflict' && triggeredSound !== 'closure_alarm') triggeredSound = 'missile_launch';
      else if (ev.category === 'chokepoint' && !triggeredSound) triggeredSound = 'sonar_ping';
      else if (ev.category === 'diplomacy' && !triggeredSound) triggeredSound = 'diplomatic_tone';
      else if ((ev.category === 'stockpile' || ev.category === 'trade') && !triggeredSound) {
        triggeredSound = 'radio_chatter';
      }
    }

    if (triggeredSound) {
      audioEngine.playEvent(triggeredSound);
    }
  }, [snapshot]);

  return (
    <div style={styles.root}>
      <HUD
        snapshot={snapshot}
        speed={speed}
        muted={muted}
        ambientVolume={ambientVolume}
        onSetSpeed={setSpeed}
        onStep={step}
        onToggleMute={toggleMute}
        onChangeVolume={setAmbientVolume}
      />

      <div style={styles.body}>
        {/* Left panel: country or chokepoint dossier */}
        {selectedCountry && snapshot ? (
          <CountryDossier
            iso3={selectedCountry}
            snapshot={snapshot}
            onClose={() => selectCountry(null)}
            onLocate={(lon, lat, z) => {
              setActiveTab('globe');
              focusCamera(lon, lat, z);
            }}
          />
        ) : selectedChokepoint && snapshot ? (
          <ChokepointDossier
            chokepointId={selectedChokepoint}
            snapshot={snapshot}
            onClose={() => selectChokepoint(null)}
            onLocate={(lon, lat, z) => {
              setActiveTab('globe');
              focusCamera(lon, lat, z);
            }}
          />
        ) : (
          <div style={styles.leftPlaceholder}>
            <div style={styles.hintBox}>
              <div style={styles.hintTitle}>INTEL DOSSIER</div>
              <div style={styles.hint}>
                Click any country polygon, centroid pin, or maritime chokepoint to inspect stockpiles,
                flows, bypasses, and dyadic relations.
              </div>
              {snapshot && (
                <div style={styles.quickList}>
                  <div style={styles.quickTitle}>KEY ACTORS</div>
                  <div style={styles.quickGrid}>
                    {Object.keys(snapshot.countries)
                      .sort()
                      .map((iso) => (
                        <button
                          key={iso}
                          onClick={() => selectCountry(iso)}
                          style={styles.quickBtn}
                          data-testid={`quick-country-${iso}`}
                        >
                          {iso}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Centre: Globe or Analytical View */}
        <div style={styles.centerWrapper}>
          {!ready && (
            <div style={styles.loadingOverlay}>
              <div style={styles.loadingText}>INITIALISING SIMULATION…</div>
            </div>
          )}
          {error && (
            <div style={{ ...styles.loadingOverlay, background: 'rgba(138,43,43,0.85)' }}>
              <div style={styles.loadingText}>ERROR: {error}</div>
            </div>
          )}

          {activeTab === 'globe' && (
            <GlobeView
              snapshot={snapshot}
              selectedCountry={selectedCountry}
              focusTarget={focusTarget}
              onSelectCountry={selectCountry}
              onSelectChokepoint={selectChokepoint}
              onZoomTierChange={setZoomTier}
            />
          )}
          {activeTab === 'sankey' && (
            <TradeSankey
              snapshot={snapshot}
              selectedCountry={selectedCountry}
              onSelectCountry={selectCountry}
            />
          )}
          {activeTab === 'matrix' && (
            <TradeMatrix
              snapshot={snapshot}
              onSelectCountry={selectCountry}
            />
          )}
          {activeTab === 'dyads' && (
            <DyadNetwork
              snapshot={snapshot}
              selectedCountry={selectedCountry}
              onSelectCountry={selectCountry}
            />
          )}
        </div>

        {/* Right panel: event feed / situation brief / charts */}
        <RightBriefingPanel
          snapshot={snapshot}
          history={history}
          onSelectEvent={selectEvent}
          onIntervene={intervene}
        />
      </div>

      {/* Bottom Scenario & Layer Bar */}
      <ScenarioBar
        activeScenarioId={activeScenarioId}
        activeTab={activeTab}
        zoomTier={zoomTier}
        onSelectScenario={loadScenario}
        onSelectTab={setActiveTab}
      />

      {/* Causal Chain Inspector Modal */}
      {selectedEventId && snapshot && (
        <CausalModal
          eventId={selectedEventId}
          events={snapshot.recentEvents}
          onClose={() => selectEvent(null)}
        />
      )}
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  root: {
    display: 'flex',
    flexDirection: 'column',
    width: '100vw',
    height: '100vh',
    background: '#14181d',
    color: '#e8e2d0',
    overflow: 'hidden',
  },
  body: {
    display: 'flex',
    flex: 1,
    overflow: 'hidden',
  },
  centerWrapper: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  leftPlaceholder: {
    width: 280,
    flexShrink: 0,
    background: '#1b2026',
    borderRight: '1px solid rgba(232,226,208,0.3)',
    display: 'flex',
    flexDirection: 'column',
    padding: 14,
    overflowY: 'auto',
  },
  hintBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  hintTitle: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    letterSpacing: '0.1em',
    color: '#d9a441',
  },
  hint: {
    fontFamily: "'IBM Plex Sans', sans-serif",
    fontSize: 11,
    color: 'rgba(232,226,208,0.55)',
    lineHeight: 1.5,
  },
  quickList: {
    marginTop: 8,
    paddingTop: 10,
    borderTop: '1px solid rgba(232,226,208,0.15)',
  },
  quickTitle: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 9,
    letterSpacing: '0.09em',
    color: 'rgba(232,226,208,0.4)',
    marginBottom: 8,
  },
  quickGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: 6,
  },
  quickBtn: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 10,
    padding: '5px 0',
  },
  loadingOverlay: {
    position: 'absolute',
    inset: 0,
    background: 'rgba(20,24,29,0.88)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  loadingText: {
    fontFamily: "'IBM Plex Mono', monospace",
    fontSize: 14,
    letterSpacing: '0.12em',
    color: '#d9a441',
    textTransform: 'uppercase',
  },
};
