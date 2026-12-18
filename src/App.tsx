import { useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { Workbench } from './components/Workbench';
import { RuneLibrary, type LibraryFilter } from './components/RuneLibrary';
import { Spellbook } from './components/Spellbook';
import { ShareDialog } from './components/ShareDialog';
import { Onboarding } from './components/Onboarding';
import { SaveSpellDialog } from './components/SaveSpellDialog';
import { Toasts } from './components/Toasts';
import { useGame } from './state/useGame';
import { getRune } from './data/runes';
import type { RuneId } from './engine/types';
import type { SpellbookEntry } from './state/types';

type MobileTab = 'bench' | 'library';

export function App(): React.ReactElement {
  const game = useGame();
  const [selectedRuneId, setSelectedRuneId] = useState<RuneId | null>(null);
  const [category, setCategory] = useState<LibraryFilter>('all');
  const [query, setQuery] = useState('');
  const [spellbookOpen, setSpellbookOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareInitial, setShareInitial] = useState<{ runes: RuneId[]; name: string } | null>(null);
  const [helpOpen, setHelpOpen] = useState(!game.settings.seenIntro);
  const [saveOpen, setSaveOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState<MobileTab>('bench');

  /* reflect motion preference on <html> so CSS can calm itself */
  useEffect(() => {
    document.documentElement.dataset.motion = game.reducedMotion ? 'reduced' : 'full';
  }, [game.reducedMotion]);

  /* lock scroll while a modal is open */
  const anyModalOpen = spellbookOpen || shareOpen || helpOpen || saveOpen;
  useEffect(() => {
    document.body.classList.toggle('is-locked', anyModalOpen);
    return () => document.body.classList.remove('is-locked');
  }, [anyModalOpen]);

  /* Escape closes whichever layer is on top */
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (saveOpen) setSaveOpen(false);
      else if (shareOpen) setShareOpen(false);
      else if (spellbookOpen) setSpellbookOpen(false);
      else if (helpOpen) setHelpOpen(false);
      else if (mobileTab === 'library') setMobileTab('bench');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saveOpen, shareOpen, spellbookOpen, helpOpen, mobileTab]);

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    if (!game.settings.seenIntro) game.updateSettings({ seenIntro: true });
  }, [game]);

  const requestSave = useCallback(() => {
    if (!game.result || !game.result.ok) {
      game.pushToast({
        tone: 'info',
        title: 'ยังไม่มีคาถาให้บันทึก',
        detail: 'ร่ายคาถาที่สำเร็จก่อน แล้วค่อยกดบันทึก',
      });
      return;
    }
    setSaveOpen(true);
  }, [game]);

  const requestShare = useCallback(() => {
    if (!game.result || !game.result.ok) {
      game.pushToast({
        tone: 'info',
        title: 'ยังไม่มีสูตรให้แชร์',
        detail: 'ร่ายคาถาที่สำเร็จก่อน แล้วค่อยกดแชร์',
      });
      return;
    }
    setShareInitial({ runes: [...game.slots], name: game.result.nameTH });
    setShareOpen(true);
  }, [game]);

  const openShareForEntry = useCallback((entry: SpellbookEntry) => {
    setShareInitial({ runes: [...entry.runes], name: entry.name });
    setSpellbookOpen(false);
    setShareOpen(true);
  }, []);

  const handleAddRune = useCallback(
    (runeId: RuneId) => {
      game.addRune(runeId);
    },
    [game],
  );

  return (
    <div className="app">
      <div className="app__backdrop" aria-hidden="true">
        <div className="app__glow app__glow--1" />
        <div className="app__glow app__glow--2" />
        <div className="app__glow app__glow--3" />
        <div className="app__stars" />
      </div>

      <TopBar
        unlockedCount={game.unlocked.length}
        spellCount={game.spellbook.length}
        settings={game.settings}
        reducedMotion={game.reducedMotion}
        onOpenSpellbook={() => setSpellbookOpen(true)}
        onOpenHelp={() => setHelpOpen(true)}
        onToggleMotion={() => {
          const next = game.settings.motion === 'auto' ? 'on' : game.settings.motion === 'on' ? 'off' : 'auto';
          game.updateSettings({ motion: next });
          game.pushToast({
            tone: 'info',
            title:
              next === 'auto'
                ? 'การเคลื่อนไหว: ตามการตั้งค่าระบบ'
                : next === 'on'
                  ? 'การเคลื่อนไหว: ลดลง'
                  : 'การเคลื่อนไหว: เต็มรูปแบบ',
          });
        }}
      />

      {(game.storageRecovered || game.storageError) && (
        <div className="banner banner--warn" role="status">
          <strong>{game.storageError ? 'บันทึกข้อมูลไม่สำเร็จ' : 'กู้คืนข้อมูลบางส่วนแล้ว'}</strong>
          <span>
            {game.storageError ??
              'พบข้อมูลบันทึกบางรายการเสียหาย ระบบเก็บรายการที่ยังใช้ได้ไว้ให้แล้ว'}
          </span>
        </div>
      )}

      <main className="app__body">
        <section className="app__bench" aria-label="โต๊ะเวท">
          <Workbench
            game={game}
            onSelectRune={(runeId) => setSelectedRuneId(runeId)}
            onSaveRequest={requestSave}
            onShareRequest={requestShare}
          />
        </section>

        <aside className="app__library" data-open={mobileTab === 'library'} aria-label="คลังรูน">
          <RuneLibrary
            unlocked={game.unlocked}
            discovery={game.discovery}
            query={query}
            onQueryChange={setQuery}
            category={category}
            onCategoryChange={setCategory}
            selectedRuneId={selectedRuneId}
            onSelectRune={setSelectedRuneId}
            onAddRune={handleAddRune}
            canAdd={game.canAddMore}
            slots={game.slots}
          />
          <button
            type="button"
            className="library-close"
            onClick={() => setMobileTab('bench')}
          >
            กลับสู่โต๊ะเวท
          </button>
        </aside>

        {mobileTab === 'library' && (
          <div className="app__sheet-scrim" onClick={() => setMobileTab('bench')} aria-hidden="true" />
        )}
      </main>

      <nav className="mobile-nav" aria-label="เมนูมือถือ">
        <button
          type="button"
          className={`mobile-nav__btn ${mobileTab === 'bench' ? 'is-active' : ''}`}
          onClick={() => setMobileTab('bench')}
        >
          โต๊ะเวท
        </button>
        <button
          type="button"
          className={`mobile-nav__btn ${mobileTab === 'library' ? 'is-active' : ''}`}
          onClick={() => setMobileTab('library')}
        >
          คลังรูน
          <span className="mobile-nav__badge">{game.unlocked.length}</span>
        </button>
        <button type="button" className="mobile-nav__btn" onClick={() => setSpellbookOpen(true)}>
          สมุดเวท
          <span className="mobile-nav__badge">{game.spellbook.length}</span>
        </button>
        <button type="button" className="mobile-nav__btn" onClick={requestSave}>
          บันทึก
        </button>
      </nav>

      <Onboarding open={helpOpen} onClose={closeHelp} />

      <Spellbook
        open={spellbookOpen}
        entries={game.spellbook}
        onClose={() => setSpellbookOpen(false)}
        onLoad={(id) => {
          game.loadSpell(id);
          setSpellbookOpen(false);
          setMobileTab('bench');
        }}
        onRename={game.renameSpell}
        onDelete={game.deleteSpell}
        onShare={openShareForEntry}
      />

      <ShareDialog
        open={shareOpen}
        initial={shareInitial}
        unlocked={game.unlocked}
        onClose={() => setShareOpen(false)}
        onImport={(runes) => {
          game.loadRunes(runes);
          setMobileTab('bench');
        }}
        pushToast={game.pushToast}
      />

      <SaveSpellDialog
        open={saveOpen}
        suggestedName={game.result && game.result.ok ? game.result.nameTH : ''}
        onCancel={() => setSaveOpen(false)}
        onSave={(name) => {
          const entry = game.saveCurrent(name);
          setSaveOpen(false);
          if (entry) {
            game.pushToast({
              tone: 'good',
              title: `“${entry.name}” อยู่ในสมุดเวทแล้ว`,
              detail: entry.runes.map((rune) => getRune(rune)?.nameTH ?? rune).join(' → '),
            });
          }
        }}
      />

      <Toasts toasts={game.toasts} onDismiss={game.dismissToast} />
    </div>
  );
}
