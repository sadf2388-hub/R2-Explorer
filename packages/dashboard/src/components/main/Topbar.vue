<script setup lang="ts">
import {
	Box,
	Check,
	Command,
	Monitor,
	Moon,
	PanelLeft,
	Sun,
} from "lucide-vue-next";
import {
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuPortal,
	DropdownMenuRoot,
	DropdownMenuTrigger,
} from "reka-ui";
import { useAuthStore } from "stores/auth-store";
import { useMainStore } from "stores/main-store";
import { choose, theme } from "../../lib/theme";
import BucketPicker from "./BucketPicker.vue";
defineOptions({ name: "TopBar" });
const mainStore = useMainStore();
defineEmits(["toggle", "commands"]);
</script>
<template>
  <button class="icon-btn" aria-label="切换侧边栏" @click="$emit('toggle')"><PanelLeft/></button>
  <div class="brand"><span><Box/></span>R2-Explorer</div>
  <BucketPicker v-if="mainStore.buckets.length>1"/>
  <div class="grow"/>
  <button v-if="mainStore.auth?.type==='basic-auth'" @click="useAuthStore().LogOut($router)">退出登录</button>
  <RouterLink v-if="mainStore.canSignIn" :to="{name:'login'}">登录</RouterLink>
  <button class="commands" aria-label="命令面板" @click="$emit('commands')"><Command/><span>命令</span><kbd>Ctrl K</kbd></button>
  <DropdownMenuRoot><DropdownMenuTrigger class="icon-btn" aria-label="外观"><component :is="theme==='light'?Sun:theme==='dark'?Moon:Monitor"/></DropdownMenuTrigger>
    <DropdownMenuPortal><DropdownMenuContent class="menu" align="end" :side-offset="6">
      <DropdownMenuItem v-for="(label,id) in {auto:'跟随系统',light:'浅色',dark:'深色'}" :key="id" @select="choose(id)">{{label}}<Check v-if="theme===id" class="ml-auto"/></DropdownMenuItem>
    </DropdownMenuContent></DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
