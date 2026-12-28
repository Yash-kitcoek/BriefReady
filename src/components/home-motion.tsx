"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { TabList, TabPanel } from "./ui";

/** Leans towards the mouse. Touch and reduced-motion visitors get it flat. */
export function Tilt({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  function lean(e: PointerEvent) {
    if (e.pointerType !== "mouse" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const box = ref.current!.getBoundingClientRect();
    ref.current!.style.setProperty("--x", String((e.clientX - box.left) / box.width - 0.5));
    ref.current!.style.setProperty("--y", String((e.clientY - box.top) / box.height - 0.5));
  }
  function rest() {
    ref.current!.style.removeProperty("--x");
    ref.current!.style.removeProperty("--y");
  }
  return <div ref={ref} onPointerMove={lean} onPointerLeave={rest} className="tilt">{children}</div>;
}

type Step = { name: string; text: string; visual: ReactNode };

/** Wide screens: the picture stays put and changes as the steps scroll past. Small screens: each step has its own picture. */
export function Steps({ steps }: { steps: Step[] }) {
  const [active, setActive] = useState(0);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => { for (const e of entries) if (e.isIntersecting) setActive([...list.current!.children].indexOf(e.target)); },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    for (const item of list.current!.children) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="grid gap-x-12 lg:grid-cols-[1fr_1.1fr]">
      <ol ref={list}>
        {steps.map((s, i) => (
          <li key={s.name} className="py-6 lg:flex lg:min-h-[70vh] lg:flex-col lg:justify-center">
            <div className={`rounded-2xl border p-5 transition duration-500 sm:p-6 ${active === i ? "border-line bg-paper shadow-float" : "border-line bg-paper lg:translate-x-2 lg:border-transparent lg:bg-transparent"}`}>
              <h3 className="flex items-center gap-3 text-xl font-semibold">
                <span className={`grid size-9 shrink-0 place-items-center rounded-lg transition-colors duration-500 ${active === i ? "bg-brand text-white" : "bg-line text-ink max-lg:bg-brand max-lg:text-white"}`}>{i + 1}</span>
                {s.name}
              </h3>
              <p className="mt-3 text-lg leading-relaxed text-soft">{s.text}</p>
            </div>
            <div className="mt-4 lg:hidden">{s.visual}</div>
          </li>
        ))}
      </ol>
      <div className="max-lg:hidden">
        <div className="sticky top-28 grid h-[calc(100vh-9rem)] max-h-[44rem] items-center">
          {steps.map((s, i) => (
            <div key={s.name} aria-hidden={active !== i} className={`col-start-1 row-start-1 transition duration-500 ${active === i ? "" : `pointer-events-none opacity-0 ${i < active ? "-translate-y-6" : "translate-y-6"}`}`}>{s.visual}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

type Part = { name: string; text: string; points: string[]; image: StaticImageData; alt: string };

export function Explorer({ parts }: { parts: Part[] }) {
  const [name, setName] = useState(parts[0].name);
  const part = parts.find((p) => p.name === name)!;
  return (
    <div className="space-y-4">
      <TabList label="What is inside a project" tabs={parts.map((p) => ({ key: p.name, label: p.name }))} active={name} onChange={setName} />
      <TabPanel active={name}>
        <div className="grid items-center gap-x-10 gap-y-6 rounded-2xl border border-line bg-paper p-5 shadow-float sm:p-8 lg:grid-cols-[1fr_1.7fr]">
          <div>
            <h3 className="text-3xl font-bold tracking-tight">{part.name}</h3>
            <p className="mt-3 text-lg leading-relaxed">{part.text}</p>
            <ul className="mt-4 space-y-2">
              {part.points.map((p) => <li key={p} className="flex gap-2.5 text-soft"><span aria-hidden className="font-semibold text-confirmed">✓</span>{p}</li>)}
            </ul>
          </div>
          <Image src={part.image} alt={part.alt} sizes="(min-width: 1024px) 680px, 100vw" className="rounded-xl border border-line" />
        </div>
      </TabPanel>
    </div>
  );
}
