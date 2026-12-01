import { Container, Heading, Stack } from '@chakra-ui/react'
import type { ReactElement } from 'react'

import AboutSection from '@/about/AboutSection'
import BackupSection from '@/backup/BackupSection'
import ManageChipsEntry from '@/chips/ManageChipsEntry'

export default function SettingsScreen(): ReactElement {
  return (
    <Container maxW="lg" px="6" py="10">
      <Stack gap="6">
        <Heading as="h1" size="2xl" color="colorPalette.fg">
          Settings
        </Heading>
        <BackupSection />
        <ManageChipsEntry />
        <AboutSection />
      </Stack>
    </Container>
  )
}
