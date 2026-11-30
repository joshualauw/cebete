import { Box, Button, Heading, Stack, Text } from '@chakra-ui/react'
import { type ReactElement, useId } from 'react'
import { LuListChecks } from 'react-icons/lu'
import { Link } from 'react-router'

import { paths } from '@/navigation/paths'

/** The Chips part of Settings: a way into the screen where the user shapes their own choices. */
export default function ManageChipsEntry(): ReactElement {
  const titleId = useId()

  return (
    <Box
      as="section"
      aria-labelledby={titleId}
      bg="bg"
      borderWidth="1px"
      borderColor="border"
      borderRadius="xl"
      p="5"
    >
      <Stack gap="3">
        <Heading as="h2" id={titleId} size="lg" color="colorPalette.fg">
          Chips
        </Heading>
        <Text color="fg.muted">
          Add, rename, reorder or archive the exercises, activities and emotions you choose from in
          Movement, Downtime, Mood and Thoughts.
        </Text>
        <Button asChild variant="outline" size="lg" minH="12" alignSelf="flex-start">
          <Link to={paths.manageChips}>
            <LuListChecks aria-hidden="true" />
            Manage chips
          </Link>
        </Button>
      </Stack>
    </Box>
  )
}
