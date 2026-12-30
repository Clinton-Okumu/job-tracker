"use client";

import { Button } from "./ui/button";
import { Columns3, LayoutGrid, Trophy } from "lucide-react";
import Image from "next/image";
import { useState } from "react";

export default function ImageTabs() {
  const [activeTab, setActiveTab] = useState("organize"); // organize, hired, boards

  return (
    <section className="border-t bg-white py-12 sm:py-16">
      <div className="container mx-auto px-4">
        <div className="mx-auto max-w-6xl">
          {/* Tabs */}
          <div className="mb-6 flex flex-wrap justify-center gap-2 sm:mb-8">
            <Button
              type="button"
              aria-pressed={activeTab === "organize"}
              onClick={() => setActiveTab("organize")}
              className={`h-auto min-h-11 rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-6 sm:py-3 sm:text-sm ${
                activeTab === "organize"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              Organize Applications
            </Button>
            <Button
              type="button"
              aria-pressed={activeTab === "hired"}
              onClick={() => setActiveTab("hired")}
              className={`h-auto min-h-11 rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-6 sm:py-3 sm:text-sm ${
                activeTab === "hired"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <Trophy className="h-4 w-4" />
              Get Hired
            </Button>
            <Button
              type="button"
              aria-pressed={activeTab === "boards"}
              onClick={() => setActiveTab("boards")}
              className={`h-auto min-h-11 rounded-lg px-3 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-6 sm:py-3 sm:text-sm ${
                activeTab === "boards"
                  ? "bg-primary text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}
            >
              <Columns3 className="h-4 w-4" />
              Manage Boards
            </Button>
          </div>
          <div className="relative mx-auto max-w-5xl overflow-hidden rounded-lg border border-gray-200 shadow-xl">
            {activeTab === "organize" && (
              <Image
                src="/hero-images/hero1.png"
                alt="Kanban board for organizing job applications"
                width={1200}
                height={800}
                className="h-auto w-full"
                sizes="(max-width: 768px) calc(100vw - 2rem), 1024px"
                decoding="async"
              />
            )}

            {activeTab === "hired" && (
              <Image
                src="/hero-images/hero2.png"
                alt="Job application pipeline reaching the offer stage"
                width={1200}
                height={800}
                className="h-auto w-full"
                sizes="(max-width: 768px) calc(100vw - 2rem), 1024px"
                decoding="async"
              />
            )}

            {activeTab === "boards" && (
              <Image
                src="/hero-images/hero3.png"
                alt="Custom job tracker boards and columns"
                width={1200}
                height={800}
                className="h-auto w-full"
                sizes="(max-width: 768px) calc(100vw - 2rem), 1024px"
                decoding="async"
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
