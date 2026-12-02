"use client";

import {
  Avatar,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Text,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@the-kaizen-labs/taproot/uds";
import { Monitor, Moon, MousePointerClick, RotateCcw, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";

import { useGuideOn } from "@/components/guide/guide-switch";
import { personas } from "@/demo/fixtures";
import { restartWithGuide, setGuideOn } from "@/demo/guide/control";
import { useDemo, usePersona } from "@/demo/store";

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

/** Stands in for an account menu: switch the persona the demo is viewed as, the theme, or reset the data. */
export function PersonaMenu() {
  const router = useRouter();
  const persona = usePersona();
  const setPersona = useDemo((state) => state.setPersona);
  const reset = useDemo((state) => state.reset);
  const { theme, setTheme } = useTheme();
  const guideOn = useGuideOn();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={`Viewing as ${persona.name}. Switch persona`}
                  className="flex size-8 shrink-0 items-center justify-center rounded-full outline-none hover:bg-surface-secondary focus-visible:ring-2 focus-visible:ring-stroke-focus"
                />
              }
            />
          }
        >
          <Avatar firstName={persona.name} size="md" />
        </TooltipTrigger>
        <TooltipContent side="bottom">
          {persona.name}, {persona.title}
        </TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" side="bottom" className="w-72">
        <div className="flex items-center gap-2 px-2 py-1.5">
          <Avatar firstName={persona.name} size="lg" />
          <div className="flex min-w-0 flex-col">
            <Text className="truncate text-sm font-semibold">{persona.name}</Text>
            <Text className="truncate text-xs text-on-surface-primary-subtle">{persona.title}</Text>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={persona.id}
          onValueChange={(id) => {
            const next = personas.find((item) => item.id === id);
            if (!next) return;
            setPersona(next.id);
            router.push(next.home);
          }}
        >
          <DropdownMenuLabel>View as</DropdownMenuLabel>
          {personas.map((item) => (
            <DropdownMenuRadioItem key={item.id} value={item.id} closeOnClick>
              <span className="truncate">
                {item.name} <span className="text-on-surface-primary-subtle">· {item.title}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={setTheme}>
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          {THEMES.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setGuideOn(!guideOn)}>
          <MousePointerClick className="size-4" aria-hidden="true" />
          Guided walkthrough: {guideOn ? "on" : "off"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => {
            reset();
            if (!restartWithGuide()) router.push(personas[0]!.home);
          }}
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Reset demo data
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
