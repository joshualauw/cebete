import { Button, Container, Heading, Stack, Text, VisuallyHidden } from '@chakra-ui/react'
import { type ReactElement, useState } from 'react'
import { LuArrowLeft } from 'react-icons/lu'
import { Link } from 'react-router'

import ChipListSection from '@/chips/ChipListSection'
import { paths } from '@/navigation/paths'

export default function ManageChipsScreen(): ReactElement {
  const [announcement, setAnnouncement] = useState('')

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
            These are the emotions you pick from in Mood and Thoughts. Archiving an emotion only
            stops it being offered: entries you already made keep showing it.
          </Text>
        </Stack>
        <VisuallyHidden role="status">{announcement}</VisuallyHidden>
        <ChipListSection
          list="emotion"
          title="Emotions"
          noun="emotion"
          onAnnounce={setAnnouncement}
        />
      </Stack>
    </Container>
  )
}
