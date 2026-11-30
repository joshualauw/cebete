import { Button, Container, Heading, Stack, Text, VisuallyHidden } from '@chakra-ui/react'
import { type ReactElement, useState } from 'react'
import { LuArrowLeft } from 'react-icons/lu'
import { Link } from 'react-router'

import ChipListSection from '@/chips/ChipListSection'
import ChipListTabs, { chipTabs } from '@/chips/ChipListTabs'
import type { ChipList } from '@/chips/types'
import { paths } from '@/navigation/paths'

type ManageChipsScreenProps = {
  /** The list of the tab that is open. */
  readonly list: ChipList
}

export default function ManageChipsScreen({ list }: ManageChipsScreenProps): ReactElement {
  const [announcement, setAnnouncement] = useState('')
  const [announcedFor, setAnnouncedFor] = useState(list)
  const tab = chipTabs.find((candidate) => candidate.list === list)

  // A message about one list means nothing on another tab.
  if (announcedFor !== list) {
    setAnnouncedFor(list)
    setAnnouncement('')
  }

  return (
    <Container maxW="lg" px="6" py="10">
      <Stack gap="6">
        <Button asChild variant="ghost" minH="12" alignSelf="flex-start">
          <Link to={paths.settings}>
            <LuArrowLeft aria-hidden="true" />
            Settings
          </Link>
        </Button>
        <Stack gap="2">
          <Heading as="h1" size="2xl" color="colorPalette.fg">
            Manage chips
          </Heading>
          <Text color="fg.muted">
            These are the choices you pick from in Movement, Downtime, Mood and Thoughts. Archiving
            a chip only stops it being offered: entries you already made keep showing it.
          </Text>
        </Stack>
        <ChipListTabs current={list} />
        <VisuallyHidden role="status">{announcement}</VisuallyHidden>
        {tab ? (
          <ChipListSection
            key={tab.list}
            list={tab.list}
            title={tab.title}
            noun={tab.noun}
            onAnnounce={setAnnouncement}
          />
        ) : null}
      </Stack>
    </Container>
  )
}
