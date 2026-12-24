"use client";

import Image from "next/image";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { formatPrice } from "@/app/data/products";
import { getProducts, getSwapOptions, recommendOutfits, totalPrice, type Outfit, type ShoppingBrief } from "@/app/lib/recommendations";

type MuseContextValue = { open: () => void };
const MuseContext = createContext<MuseContextValue | null>(null);

export function MuseExperience({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [brief, setBrief] = useState<ShoppingBrief>({
    occasion: "A friend's engagement",
    budget: 5000,
    style: "Classy, not too formal",
    colours: "",
    fit: "No preference",
    notes: "",
  });
  const [step, setStep] = useState<"brief" | "loading" | "results">("brief");
  const [outfits, setOutfits] = useState<Outfit[]>([]);
  const [chosen, setChosen] = useState<Record<string, string[]>>({});
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const returnFocusTo = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      returnFocusTo?.focus();
    };
  }, [isOpen]);

  const context = useMemo(() => ({ open: () => setIsOpen(true) }), []);

  function getCurrentProducts(outfit: Outfit) {
    const ids = chosen[outfit.id] ?? outfit.productIds;
    return getProducts(ids);
  }

  function makeRecommendations(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStep("loading");
    window.setTimeout(() => {
      const next = recommendOutfits(brief);
      setOutfits(next);
      setChosen({});
      setStep("results");
    }, 500);
  }

  function swapProduct(outfit: Outfit, oldProductId: string, nextProductId: string) {
    const currentIds = chosen[outfit.id] ?? outfit.productIds;
    const nextIds = currentIds.map((id) => id === oldProductId ? nextProductId : id);
    if (totalPrice(getProducts(nextIds)) > brief.budget) return;
    setChosen((value) => ({ ...value, [outfit.id]: nextIds }));
  }

  return (
    <MuseContext.Provider value={context}>
      {children}
      {isOpen && (
        <div className="fixed inset-0 z-[100] flex justify-end" aria-label="Muse shopping assistant">
          <button aria-label="Close Muse" className="absolute inset-0 bg-[#171713]/55 backdrop-blur-[2px]" onClick={() => setIsOpen(false)} />
          <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="muse-title" className="muse-drawer relative flex h-full w-full max-w-[620px] flex-col bg-[#f8f7f4] text-[#191919] shadow-2xl outline-none">
            <header className="flex items-center justify-between border-b border-black/10 px-5 py-4 sm:px-8 sm:py-5">
              <div>
                <p className="text-[8px] tracking-[0.28em] text-[#877b68]">URBAN THEORY / PERSONAL STYLING</p>
                <h2 id="muse-title" className="mt-1 text-xl font-light tracking-tight sm:text-2xl">Muse <span className="text-[#877b68]">— your edit</span></h2>
              </div>
              <button onClick={() => setIsOpen(false)} aria-label="Close Muse" className="flex h-10 w-10 items-center justify-center border border-black/15 text-xl transition-colors hover:bg-[#efeee9]">×</button>
            </header>

            <div className="flex items-center gap-2 border-b border-black/10 px-5 py-3 text-[9px] tracking-[0.16em] sm:px-8">
              <span className={`h-1.5 w-1.5 rounded-full ${step === "brief" ? "bg-[#897759]" : "bg-[#897759]/40"}`} />
              <span className={step === "brief" ? "text-[#24241f]" : "text-[#817d74]"}>YOUR BRIEF</span>
              <span className="mx-1 h-px w-7 bg-black/15" />
              <span className={`h-1.5 w-1.5 rounded-full ${step === "results" ? "bg-[#897759]" : "bg-black/15"}`} />
              <span className={step === "results" ? "text-[#24241f]" : "text-[#817d74]"}>THE EDIT</span>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-7">
              {step === "brief" && (
                <form onSubmit={makeRecommendations} className="space-y-5">
                  <div>
                    <p className="text-[9px] tracking-[0.22em] text-[#897e6d]">LET&apos;S FIND YOUR LOOK</p>
                    <h3 className="mt-2 text-2xl font-light leading-tight sm:text-3xl">What are you dressing for?</h3>
                    <p className="mt-2 text-xs leading-5 text-[#6f6b63]">Share a few details and Muse will build a considered edit from the Urban Theory collection.</p>
                  </div>
                  <label className="block text-[10px] tracking-[0.12em] text-[#4c4942]">OCCASION
                    <input required value={brief.occasion} onChange={(event) => setBrief({ ...brief, occasion: event.target.value })} placeholder="Dinner, wedding, everyday..." className="mt-2 w-full border border-black/15 bg-white/60 px-3.5 py-3 text-sm tracking-normal outline-none transition focus:border-[#897759]" />
                  </label>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-[10px] tracking-[0.12em] text-[#4c4942]">BUDGET (INR)
                      <div className="mt-2 flex border border-black/15 bg-white/60 focus-within:border-[#897759]"><span className="px-3.5 py-3 text-sm text-[#77736b]">₹</span><input type="number" min="1" step="100" required value={brief.budget} onChange={(event) => setBrief({ ...brief, budget: Number(event.target.value) })} className="min-w-0 flex-1 bg-transparent pr-3 text-sm tracking-normal outline-none" /></div>
                    </label>
                    <label className="block text-[10px] tracking-[0.12em] text-[#4c4942]">PREFERRED STYLE
                      <input value={brief.style} onChange={(event) => setBrief({ ...brief, style: event.target.value })} placeholder="Relaxed, polished..." className="mt-2 w-full border border-black/15 bg-white/60 px-3.5 py-3 text-sm tracking-normal outline-none transition focus:border-[#897759]" />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="block text-[10px] tracking-[0.12em] text-[#4c4942]">COLOUR PREFERENCES
                      <input value={brief.colours} onChange={(event) => setBrief({ ...brief, colours: event.target.value })} placeholder="Olive, navy, neutrals..." className="mt-2 w-full border border-black/15 bg-white/60 px-3.5 py-3 text-sm tracking-normal outline-none transition focus:border-[#897759]" />
                    </label>
                    <label className="block text-[10px] tracking-[0.12em] text-[#4c4942]">FIT PREFERENCE
                      <select value={brief.fit} onChange={(event) => setBrief({ ...brief, fit: event.target.value })} className="mt-2 w-full border border-black/15 bg-white/60 px-3.5 py-3 text-sm tracking-normal outline-none transition focus:border-[#897759]">
                        <option>No preference</option><option>Relaxed</option><option>Regular</option><option>Slim</option>
                      </select>
                    </label>
                  </div>
                  <label className="block text-[10px] tracking-[0.12em] text-[#4c4942]">ANYTHING ELSE?
                    <textarea value={brief.notes} onChange={(event) => setBrief({ ...brief, notes: event.target.value })} rows={3} placeholder="Tell Muse a little more about what you have in mind..." className="mt-2 w-full resize-y border border-black/15 bg-white/60 px-3.5 py-3 text-sm leading-5 tracking-normal outline-none transition focus:border-[#897759]" />
                  </label>
                  <div className="border-l-2 border-[#b6a88f] bg-[#efeee9] px-4 py-3 text-xs leading-5 text-[#5d594f]">
                    <span className="block text-[8px] tracking-[0.2em] text-[#827663]">TRY A BRIEF LIKE</span>
                    <span className="mt-1 block">“I have a friend&apos;s engagement. I want something classy but not too formal, under ₹5,000.”</span>
                  </div>
                  <button type="submit" className="flex w-full items-center justify-between bg-[#252521] px-5 py-4 text-[10px] tracking-[0.18em] text-white transition-colors hover:bg-[#403f38]">
                    BUILD MY EDIT <span aria-hidden="true">→</span>
                  </button>
                </form>
              )}

              {step === "loading" && (
                <div className="flex min-h-[55vh] flex-col items-center justify-center text-center" role="status" aria-live="polite">
                  <div className="mb-5 h-10 w-10 animate-spin rounded-full border border-[#d6d0c5] border-t-[#897759]" />
                  <p className="text-[9px] tracking-[0.24em] text-[#897e6d]">CURATING YOUR EDIT</p>
                  <p className="mt-2 text-sm text-[#6f6b63]">Matching your brief to the current collection...</p>
                </div>
              )}

              {step === "results" && (
                <div className="space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-[9px] tracking-[0.22em] text-[#897e6d]">YOUR PERSONAL EDIT</p>
                      <h3 className="mt-2 text-2xl font-light sm:text-3xl">A look for your plans.</h3>
                      <p className="mt-2 text-xs leading-5 text-[#6f6b63]">{outfits.length} {outfits.length === 1 ? "look" : "looks"} found within {formatPrice(brief.budget)}.</p>
                      {outfits.length < 3 && <p className="mt-2 max-w-md text-[10px] leading-4 text-[#7a756b]">The current catalogue has two shirt options and one trouser option. At this budget, it supports {outfits.length} distinct outfit combinations; more product options would allow Muse to build a broader edit.</p>}
                    </div>
                    <button onClick={() => setStep("brief")} className="shrink-0 border-b border-[#8e806b] pb-1 text-[9px] tracking-[0.12em] text-[#645b4e]">EDIT BRIEF</button>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[9px] text-[#645e54]">
                    {[brief.occasion, brief.style, brief.colours, brief.fit].filter(Boolean).map((value) => <span key={value} className="border border-black/10 bg-white/60 px-2.5 py-1.5">{value}</span>)}
                  </div>
                  {(brief.style || brief.colours || brief.fit !== "No preference") && <p className="text-[10px] leading-4 text-[#7a756b]">Your style, colour and fit notes are saved with your brief. The current catalogue has no structured style, colour or fit details, so recommendations are based on available products and prices.</p>}

                  {outfits.length === 0 ? (
                    <div className="border border-black/10 bg-white/50 px-5 py-8 text-center">
                      <p className="text-lg font-light">Nothing fits that budget yet.</p>
                      <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-[#6f6b63]">Try increasing your budget or editing your brief. Muse only recommends products in the current Urban Theory catalogue.</p>
                      <button onClick={() => setStep("brief")} className="mt-5 border border-[#252521] px-5 py-3 text-[9px] tracking-[0.16em]">EDIT MY BRIEF</button>
                    </div>
                  ) : (
                    <>
                      {outfits.map((outfit, index) => {
                        const currentProducts = getCurrentProducts(outfit);
                        const total = totalPrice(currentProducts);
                        return (
                          <article key={outfit.id} className="border border-black/10 bg-white/50">
                            <div className="flex items-start justify-between gap-3 border-b border-black/10 px-4 py-3.5 sm:px-5">
                              <div><p className="text-[8px] tracking-[0.2em] text-[#897e6d]">THE MUSE EDIT / 0{index + 1}</p><p className="mt-1 text-xs leading-5 text-[#5f5b53]">{outfit.reason}</p></div>
                              <span className="shrink-0 text-[10px] tracking-[0.1em]">{formatPrice(total)}</span>
                            </div>
                            <div className="space-y-3 p-3 sm:p-4">
                              {currentProducts.map((product) => {
                                const swapOptions = getSwapOptions(product, { ...outfit, productIds: currentProducts.map(({ id }) => id) }, brief.budget);
                                return (
                                  <div key={`${outfit.id}-${product.id}`} className="flex gap-3">
                                    <div className="relative h-[82px] w-[65px] shrink-0 overflow-hidden bg-[#e9e7e2] sm:h-[96px] sm:w-[76px]">
                                      <Image src={product.image} alt={product.alt} fill sizes="76px" className="object-cover" />
                                    </div>
                                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                                      <div className="min-w-0"><p className="text-[8px] tracking-[0.16em] text-[#817b70]">{product.category}</p><p className="mt-1 text-xs sm:text-sm">{product.name}</p><p className="mt-1 text-xs">{formatPrice(product.price)}</p></div>
                                      <label className="shrink-0 text-right text-[8px] tracking-[0.1em] text-[#736b5e]">
                                        {swapOptions.length ? "SWAP" : "NO ALTERNATIVE"}
                                        {swapOptions.length > 0 && <select aria-label={`Swap ${product.name}`} value={product.id} onChange={(event) => swapProduct(outfit, product.id, event.target.value)} className="mt-1 block max-w-[138px] border border-black/15 bg-[#f8f7f4] px-2 py-2 text-[10px] tracking-normal text-[#24241f]">
                                          <option value={product.id}>{product.name}</option>
                                          {swapOptions.map((option) => <option key={option.id} value={option.id}>{option.name} · {formatPrice(option.price)}</option>)}
                                        </select>}
                                      </label>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            <div className="flex items-center justify-between border-t border-black/10 px-4 py-3 text-[10px] tracking-[0.1em] sm:px-5">
                              <span>TOTAL OUTFIT</span><span>{formatPrice(total)}</span>
                            </div>
                            <div className="flex items-center justify-between bg-[#efeee9] px-4 py-2.5 text-[10px] text-[#645e54] sm:px-5">
                              <span>LEFT IN YOUR BUDGET</span><span>{formatPrice(Math.max(0, brief.budget - total))}</span>
                            </div>
                          </article>
                        );
                      })}
                      <p className="border-l-2 border-[#b6a88f] px-3 py-1 text-[10px] leading-4 text-[#716a5e]">This edit uses the four products currently in the Urban Theory catalogue. Only products with known catalogue prices are included.</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}
    </MuseContext.Provider>
  );
}

export function MuseTrigger({ variant }: { variant: "inline" | "floating" }) {
  const muse = useContext(MuseContext);
  if (!muse) return null;
  if (variant === "floating") {
    return <button onClick={muse.open} aria-label="Style with Muse" className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-full bg-[#242420] px-3.5 py-3 text-white shadow-2xl transition-transform hover:scale-105 sm:bottom-6 sm:right-6 sm:gap-3 sm:px-5 sm:py-4"><span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/50 text-sm">M</span><span className="text-[9px] tracking-[0.14em] sm:text-[10px] sm:tracking-[0.18em]">STYLE WITH MUSE</span></button>;
  }
  return <button onClick={muse.open} className="mt-7 border border-white/60 px-8 py-3.5 text-[9px] tracking-[0.18em] transition-colors hover:bg-white hover:text-black sm:mt-9 sm:px-9 sm:py-4 sm:text-[10px] sm:tracking-[0.2em]">DISCOVER MUSE</button>;
}

