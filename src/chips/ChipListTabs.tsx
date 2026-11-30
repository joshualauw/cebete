import { chakra, Flex } from '@chakra-ui/react'
import type { ReactElement } from 'react'
import type { IconType } from 'react-icons'
import { LuBookOpen, LuDumbbell, LuSmile } from 'react-icons/lu'

import { paths } from '@/navigation/paths'
import SwitcherTab from '@/navigation/SwitcherTab'

import type { ChipList } from './types'

type ChipTab = {
  readonly list: ChipList
  /** The name of the tab and of its section, for example "Exercises". */
  readonly title: string
  /** What the list holds, in one word, for example "exercise". */
  readonly noun: string
  readonly path: string
  readonly icon: IconType
}

/** In the order shown. Each icon is the one of the part of the app that the list feeds. */
export const chipTabs: readonly ChipTab[] = [
  {
    list: 'exercise',
    title: 'Exercises',
    noun: 'exercise',
    path: paths.manageChipsExercises,
    icon: LuDumbbell,
  },
  {
    list: 'activity',
    title: 'Activities',
    noun: 'activity',
    path: paths.manageChipsActivities,
    icon: LuBookOpen,
  },
  {
    list: 'emotion',
    title: 'Emotions',
    noun: 'emotion',
    path: paths.manageChipsEmotions,
    icon: LuSmile,
  },
]

type ChipListTabsProps = {
  readonly current: ChipList
}

/** The tabs that switch between the chip lists on the Manage chips screen. */
export default function ChipListTabs({ current }: ChipListTabsProps): ReactElement {
  return (
    <chakra.nav aria-label="Chip lists">
      <Flex>
        {chipTabs.map(({ list, title, path, icon }) => (
          <SwitcherTab
            key={list}
            label={title}
            path={path}
            icon={icon}
            current={list === current}
          />
        ))}
      </Flex>
    </chakra.nav>
  )
}
