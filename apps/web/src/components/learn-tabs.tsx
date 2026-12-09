'use client';

import type { ReactNode } from 'react';
import { Tab, TabList, TabPanel, Tabs } from 'react-aria-components';
import { TAB_CLASS } from './ds/tabs';

export type LearnTab = 'licoes' | 'desafios';

/**
 * Abas de "Aprender a jogar": lições numa, desafios na outra, cada uma com quantos faltam. O
 * conteúdo chega pronto do servidor; `initial` vem do endereço (`?aba=desafios`).
 */
export function LearnTabs({
  label,
  initial,
  tabs,
}: {
  label: string;
  initial: LearnTab;
  tabs: { id: LearnTab; title: string; content: ReactNode }[];
}) {
  return (
    <Tabs defaultSelectedKey={initial} className="space-y-6">
      <TabList aria-label={label} className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <Tab key={tab.id} id={tab.id} className={TAB_CLASS}>
            {tab.title}
          </Tab>
        ))}
      </TabList>
      {tabs.map((tab) => (
        <TabPanel
          key={tab.id}
          id={tab.id}
          className="space-y-8 rounded-xl data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-4 data-[focus-visible]:outline-focus"
        >
          {tab.content}
        </TabPanel>
      ))}
    </Tabs>
  );
}
