import React, { useEffect } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Sparkles
} from "lucide-react";
import { Link } from "react-router-dom";
import { MinimalistHero } from "../components/ui/minimalist-hero";
import {
  ImageIcon,
  Layers,
  MousePointer
} from "../components/ui/Icons";

const INTERIOR_IMAGES = [
  "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&q=80&w=800",
  "https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&q=80&w=800",
  "https://images.unsplash.com/photo-1616137422495-1e9e46e2aa77?auto=format&fit=crop&q=80&w=800",
  "https://images.unsplash.com/photo-1617104424032-b9bd6972d0e4?auto=format&fit=crop&q=80&w=800",
];

export default function Landing() {
  useEffect(() => {
    // Force light theme and clean background
    document.documentElement.classList.remove('dark-theme');
    document.body.style.backgroundColor = '#ffffff';
    return () => {
      document.body.style.backgroundColor = '';
    };
  }, []);

  return (
    <div className="bg-white text-black min-h-screen font-sans selection:bg-yellow-200">
      {/* 1. HERO SECTION (Minimalist White) */}
      <section className="relative">
        <MinimalistHero
          logoText="RoomAI"
          mainText="Transform your living space with neural rendering. Simply upload a photo and watch as our AI reimagines your room in 30+ sophisticated styles instantly."
          readMoreLink="#what-is-it"
          imageSrc="https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&q=80&w=800"
          imageAlt="Minimalist Interior Design"
          overlayText={{
            part1: 'less is',
            part2: 'more.',
          }}
        />
      </section>

      {/* 2. HOW TO USE (Updated Premium Style) */}
      <section id="how-it-works" className="py-32 px-6 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="mb-20 text-center animate-in fade-in slide-in-from-bottom-4 duration-1000">
            <span className="text-xs font-bold uppercase tracking-[0.3em] text-yellow-500 mb-4 block">The Process</span>
            <h2 className="text-6xl font-black tracking-tighter mb-6">Three Steps to Perfection</h2>
            <p className="text-zinc-500 max-w-xl mx-auto text-lg">Our seamless workflow takes the guesswork out of interior design, giving you professional results instantly.</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: <ImageIcon className="w-8 h-8 text-black" />,
                title: "Capture & Upload",
                desc: "Snap a high-quality photo of your current space from a wide angle to capture the full context.",
                step: "01"
              },
              {
                icon: <Layers className="w-8 h-8 text-black" />,
                title: "Select Your Style",
                desc: "Choose from 30+ curated aesthetics, from Mid-Century Modern to tranquil Japandi minimalism.",
                step: "02"
              },
              {
                icon: <Sparkles className="w-8 h-8 text-black" />,
                title: "Neural Rendering",
                desc: "Our spatial intelligence engine generates a photorealistic redesign in under 30 seconds.",
                step: "03"
              }
            ].map((step, i) => (
              <div key={i} className="group relative p-10 rounded-[2.5rem] bg-zinc-50/50 border border-zinc-100/80 hover:bg-white hover:border-white hover:shadow-[0_32px_64px_-16px_rgba(0,0,0,0.1)] transition-all duration-500">
                <div className="absolute top-8 right-10 text-5xl font-black text-black/5 group-hover:text-yellow-500/10 transition-colors uppercase italic">{step.step}</div>
                <div className="w-16 h-16 bg-white rounded-3xl flex items-center justify-center mb-8 shadow-sm group-hover:scale-110 group-hover:rotate-3 transition-transform duration-500 border border-zinc-50">
                  {step.icon}
                </div>
                <h3 className="text-2xl font-black mb-4 tracking-tight">{step.title}</h3>
                <p className="text-zinc-500 text-sm leading-relaxed font-medium">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. WHAT IS IT (Core Value) */}
      <section id="what-is-it" className="py-24 px-6 bg-zinc-50 overflow-hidden">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <div className="relative">
            <div className="absolute -top-12 -left-12 w-64 h-64 bg-yellow-200/40 rounded-full blur-3xl animate-pulse"></div>
            <img
              src="https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&q=80&w=800"
              className="relative z-10 w-full rounded-[2.5rem] shadow-2xl transition-all duration-700"
              alt="AI Design"
            />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-zinc-400 mb-4 block">The Neural Frontier</span>
            <h2 className="text-5xl font-black tracking-tighter mb-8 leading-[0.9]">Beyond Visuals: Spatial Intelligence</h2>
            <p className="text-zinc-600 mb-8 text-lg leading-relaxed">
              RoomAI isn't just an image filter. It's a spatial engine that understands geometry, depth, and lighting. We utilize proprietary neural architectures to ensure that every redesign maintains structural integrity while completely transforming aesthetic character.
            </p>
            <div className="space-y-4 mb-10">
              {["Photorealistic Material Mapping", "Dynamic Lighting Simulation", "Spatial Consistency Guaranteed"].map((feat, i) => (
                <div key={i} className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-yellow-500" />
                  <span className="font-medium text-black">{feat}</span>
                </div>
              ))}
            </div>
            <Link to="/register" className="inline-flex items-center gap-2 px-8 py-4 bg-black text-white rounded-full font-bold hover:bg-zinc-800 transition-colors">
              Experience Neural Design <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      {/* 4. THE DIFFERENCE */}
      <section id="difference" className="py-24 px-6 bg-white">
        <div className="max-w-4xl mx-auto text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">Why RoomAI?</h2>
          <p className="text-zinc-500">The most efficient way to visualize your future home.</p>
        </div>
        <div className="max-w-7xl mx-auto grid md:grid-cols-2 gap-8">
          <div className="p-10 rounded-3xl border border-zinc-100 bg-zinc-50/50">
            <h3 className="text-xl font-bold mb-6 text-zinc-400">Traditional Methods</h3>
            <ul className="space-y-4">
              <li className="flex items-center gap-3 text-zinc-400 line-through">Expensive interior designers</li>
              <li className="flex items-center gap-3 text-zinc-400 line-through">Weeks of waiting for moodboards</li>
              <li className="flex items-center gap-3 text-zinc-400 line-through">Difficulty visualizing final results</li>
              <li className="flex items-center gap-3 text-zinc-400 line-through">High cost of experimentation</li>
            </ul>
          </div>
          <div className="p-10 rounded-3xl bg-black text-white ring-1 ring-white/10 shadow-2xl">
            <h3 className="text-xl font-bold mb-6 text-yellow-400 italic underline">The RoomAI Way</h3>
            <ul className="space-y-4">
              <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-yellow-400" /> Professional results at 1% of the cost</li>
              <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-yellow-400" /> Instant photorealistic renders</li>
              <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-yellow-400" /> Endless style experimentation</li>
              <li className="flex items-center gap-3"><CheckCircle2 className="w-5 h-5 text-yellow-400" /> Precise spatial preservation</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. STYLES SHOWCASE */}
      <section id="styles" className="py-24 px-6 bg-white border-t border-zinc-100">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-16 gap-8">
            <div className="max-w-xl">
              <h2 className="text-5xl font-black tracking-tighter mb-4">30+ Design Styles</h2>
              <p className="text-zinc-500 text-lg">From timeless classics to modern trends, our engine is trained on thousands of professional portfolios.</p>
            </div>
            <Link to="/register" className="px-8 py-3 border-2 border-black font-bold uppercase tracking-widest hover:bg-black hover:text-white transition-all">
              See All Styles
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { name: "Modern Luxury", img: INTERIOR_IMAGES[0], span: "col-span-2 row-span-2" },
              { name: "Minimalist", img: INTERIOR_IMAGES[1], span: "col-span-1" },
              { name: "Scandinavian", img: INTERIOR_IMAGES[2], span: "col-span-1" },
              { name: "Traditional", img: INTERIOR_IMAGES[3], span: "col-span-2" },
            ].map((style, i) => (
              <div key={i} className={`relative overflow-hidden rounded-2xl group ${style.span}`}>
                <img
                  src={style.img}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  alt={style.name}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-6">
                  <span className="text-white font-bold tracking-widest uppercase text-sm">{style.name}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

    </div>
  );
}
