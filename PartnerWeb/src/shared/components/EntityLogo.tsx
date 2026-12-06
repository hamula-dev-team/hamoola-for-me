import React from 'react'
import { EntityLogo3D } from '@hamoola/web-ui'
import type { EntityKind } from '../../features/dashboard/types/dashboard.types'

interface EntityLogoProps {
  entityKind: EntityKind
  name: string
  logoUrl?: string | null
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export const EntityLogo: React.FC<EntityLogoProps> = ({
  entityKind,
  name,
  logoUrl,
  size = 'md',
  className,
}) => {
  return (
    <EntityLogo3D
      entityKind={entityKind}
      name={name}
      logoUrl={logoUrl}
      size={size}
      className={className}
    />
  )
}
