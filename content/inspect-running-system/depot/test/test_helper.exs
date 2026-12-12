Code.require_file("../tools/live_node.exs", __DIR__)
LiveNode.start_origin("test")
ExUnit.start()
