import { mount } from 'svelte'
import App from './App.svelte'
import './stil.css'

const mål = document.getElementById('app')
if (!mål) throw new Error('Mangler #app')
mount(App, { target: mål })
