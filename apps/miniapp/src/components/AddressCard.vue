<script setup lang="ts">
import type { Address } from '@morishop/shared';
defineProps<{ address: Address }>();
</script>
<template>
  <view class="panel"
    ><view
      >{{ address.receiver }} {{ address.phone }}
      {{ address.isDefault ? '默认' : '' }}</view
    ><text>{{ address.region }} {{ address.detail }}</text></view
  >
</template>
